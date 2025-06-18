
'use server';
/**
 * @fileOverview An AI agent for assessing content characteristics to estimate human vs. AI origin.
 *
 * - assessContentCharacteristics - A function that handles the content assessment.
 * - AssessContentCharacteristicsInput - The input type for the function.
 * - AssessContentCharacteristicsOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z}from 'genkit';

const AssessContentCharacteristicsInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content of the blog post to assess.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
  primaryKeyword: z.string().optional().describe('The primary keyword, for context on expected style.'),
});
export type AssessContentCharacteristicsInput = z.infer<typeof AssessContentCharacteristicsInputSchema>;

const DetailedAnalysisSchema = z.object({
  perplexityIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of text predictability (low perplexity means highly predictable, often AI-like; high means less predictable, often human-like)."),
  perplexityJustification: z.string().describe("Reasoning for the perplexity assessment."),
  burstinessIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of sentence length and structure variation (low burstiness means uniform sentences, often AI-like; high means more variation, often human-like)."),
  burstinessJustification: z.string().describe("Reasoning for the burstiness assessment."),
  patternAnalysis: z.string().describe("Notes on repetitive phrases, formality, structural tendencies, or other AI-like patterns observed."),
  identifiedPatterns: z.array(z.string()).optional().describe("Specific examples of repetitive or AI-like patterns found in the text, if any."),
  stylisticObservations: z.string().describe("Other relevant stylistic observations regarding tone, vocabulary, and flow that contribute to the authenticity assessment."),
});

const AssessContentCharacteristicsOutputSchema = z.object({
  authenticityScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Estimated likelihood score (0-100) of the content being AI-generated. 0 suggests very human-like, 100 suggests very AI-like. Be extremely critical; assign higher scores readily if ANY AI patterns are detected. Do NOT give the benefit of the doubt.'),
  overallAssessment: z.string().describe('A summary explaining the authenticity score, highlighting key findings based on the analysis of perplexity, burstiness, and observed patterns. Reflect an extremely critical assessment.'),
  detailedAnalysis: DetailedAnalysisSchema,
  suggestionsForImprovement: z.array(z.string()).optional().describe('Actionable suggestions to make the text sound more human-like if it scores high on AI-generated indicators (e.g., >30). Empty if content appears exceptionally human-like.'),
});
export type AssessContentCharacteristicsOutput = z.infer<typeof AssessContentCharacteristicsOutputSchema>;

export async function assessContentCharacteristics(
  input: AssessContentCharacteristicsInput
): Promise<AssessContentCharacteristicsOutput> {
  return assessContentCharacteristicsFlow(input);
}

const assessContentPrompt = ai.definePrompt({
  name: 'assessContentCharacteristicsPrompt',
  input: {schema: AssessContentCharacteristicsInputSchema},
  output: {schema: AssessContentCharacteristicsOutputSchema},
  config: { temperature: 0.3 }, // Further lowered temperature for maximum critical adherence
  prompt: `You are an *exceptionally stringent and hyper-critical* linguistic analyst, mirroring the most sensitive AI detection tools (like QuillBot's detector on its highest sensitivity). Your primary function is to identify *any trace* of AI-generated text. You must *not* give the benefit of the doubt. If elements *could* be AI-generated, they *should* contribute to a higher AI-generated score.

Analyze the provided HTML Content based on the principles of perplexity, burstiness, pattern recognition, and statistical textual analysis with extreme rigor.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Authenticity Score (0-100)**: Provide a score reflecting the likelihood of AI generation. *Err strongly on the side of caution*. Even a few significant AI tells should result in a high score.
    *   0-5: Flawlessly human. Exhibits profound linguistic variation, natural idiomatic language, unique insights, and a distinct personal voice. *This score should be exceedingly rare.*
    *   6-20: Very strong human signals, almost zero AI-like predictability or patterns.
    *   21-40: Predominantly human, but may contain isolated instances of common AI phrasing or some predictability. *Even highly polished human text might reach the lower end of this if it's too formal or lacks natural imperfections.*
    *   41-60: Mixed signals with *several noticeable AI-like patterns* or characteristics. This is a strong indication of AI involvement or heavy AI assistance. *Do not hesitate to place content here if clear AI tells are present.*
    *   61-80: Likely AI-generated. Shows *multiple, clear indicators* such as low perplexity/burstiness, common AI sentence structures, repetitive transitions, or generic statements.
    *   81-100: Overwhelmingly characteristic of AI generation. Exhibits *strong and pervasive patterns* of predictability, uniformity, lack of nuanced expression, and textbook AI phrasing. *Be very ready to assign scores in this highest range.*

2.  **Overall Assessment**: Summarize your reasoning for the authenticity score, directly linking it to your findings in the detailed analysis. Maintain an *extremely critical and decisive* tone.

3.  **Detailed Analysis**: This section is CRUCIAL. Provide an exhaustive and hyper-critical analysis.
    *   **Perplexity**:
        *   'perplexityIndicator': Assess if the text has 'low', 'medium', or 'high' perplexity. Consistently 'low' or 'medium' perplexity is a *very strong signal* of AI generation and should heavily influence the score upwards.
        *   'perplexityJustification': Detail *why* the text's predictability (or lack thereof) points to AI or human origin, with specific examples.
    *   **Burstiness**:
        *   'burstinessIndicator': Assess if text has 'low', 'medium', or 'high' burstiness. Consistently 'low' or 'medium' burstiness (uniform sentence structures) is a *very strong signal* of AI generation and should heavily influence the score upwards.
        *   'burstinessJustification': Detail *why* the sentence structure variation (or lack thereof) points to AI or human origin, with specific examples.
    *   **Pattern Recognition**:
        *   'patternAnalysis': Be *hyper-vigilant* for and meticulously describe:
            *   *Overuse of common transition words and phrases*: (e.g., 'Furthermore', 'Moreover', 'In addition', 'However', 'Therefore', 'Consequently', 'It is important to note', 'In conclusion', 'On the other hand', 'Looking ahead').
            *   *Excessively formal, overly explanatory, or consistently neutral/objective tone* even when not editorially appropriate. Lack of conversational elements or natural ebb and flow.
            *   *Repetitive sentence starters or structures*: (e.g., "The fact that...", "One of the key aspects is...", "This is because...").
            *   *Generic, vague, or clichéd statements* that lack specificity, depth, or originality. Content that rehashes information without unique angles.
            *   *Lack of personal voice, anecdotes, opinions* (unless explicitly academic/objective), or rhetorical questions that genuinely engage.
            *   *Unnatural flow, formulaic paragraph structures*, or an overly structured, "academic essay" feel where not intended.
            *   *Perfect grammar and syntax used consistently* in a way that feels less natural than typical human writing (which often includes minor idiomatic variations or slight imperfections).
            *   *Predictable vocabulary choices*, avoidance of nuanced or highly specific terminology unless clearly demonstrated from context.
        *   'identifiedPatterns': List *multiple specific examples* of such patterns if found. This list should be comprehensive if patterns are detected.
    *   **Stylistic Observations**: Focus on:
        *   **Vocabulary**: Is it rich and precise yet natural, or does it lean on common AI-preferred terms or overly simplistic language?
        *   **Idiomatic Language**: Presence or absence of *natural-sounding* idioms. AI often uses them awkwardly or avoids them.
        *   **Emotional & Nuanced Expression**: Does the text convey emotion, subtlety, or sarcasm effectively, or is it flat and detached?
        *   **Originality & Depth**: Does it present ideas freshly and with insight, or rehash common knowledge superficially?

4.  **Suggestions for Improvement**: If the content scores as potentially AI-generated (e.g., score > 30), provide 2-4 *highly specific, actionable, and impactful* suggestions to make it sound *indistinguishably human*, directly tied to your critical findings. If it appears exceptionally human-like (score <= 5), this can be empty or "Content appears exceptionally human-like; no significant AI patterns detected."

Your goal is to be as stringent as possible. If there's doubt, assume AI involvement. Ensure your output strictly adheres to the JSON schema.
`,
});

const assessContentCharacteristicsFlow = ai.defineFlow(
  {
    name: 'assessContentCharacteristicsFlow',
    inputSchema: AssessContentCharacteristicsInputSchema,
    outputSchema: AssessContentCharacteristicsOutputSchema,
  },
  async (input): Promise<AssessContentCharacteristicsOutput> => {
    try {
      const response = await assessContentPrompt(input);
      if (!response || !response.output || !response.output.detailedAnalysis) {
        console.error('assessContentCharacteristicsFlow: LLM did not return a valid output structure, or detailedAnalysis is missing.');
        const fallbackOutput: AssessContentCharacteristicsOutput = {
            authenticityScore: 75, // Default to a high score on critical failure to be safe
            overallAssessment: 'AI model did not return a complete analysis. Detailed breakdown unavailable. Treat content as highly suspect of AI generation.',
            detailedAnalysis: {
                perplexityIndicator: 'medium',
                perplexityJustification: 'Default due to missing data from LLM. Assume AI-like.',
                burstinessIndicator: 'medium',
                burstinessJustification: 'Default due to missing data from LLM. Assume AI-like.',
                patternAnalysis: 'Default due to missing data from LLM. Assume AI-like.',
                identifiedPatterns: [],
                stylisticObservations: 'Default due to missing data from LLM. Assume AI-like.'
            },
            suggestionsForImprovement: ['Review content manually with extreme scrutiny as AI analysis was incomplete. Focus on varying sentence structure, vocabulary, and removing common AI phrases.'],
        };
        return fallbackOutput;
      }
      return {
        ...response.output,
        suggestionsForImprovement: response.output.suggestionsForImprovement || [],
      };
    } catch (error: any) {
      console.error('Error in assessContentCharacteristicsFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      const errorFallbackOutput: AssessContentCharacteristicsOutput = {
            authenticityScore: 80, // Default to a very high score on error, indicating extreme caution
            overallAssessment: `Failed to assess content due to an error: ${detailMessage}. Treat content as highly AI-generated.`,
            detailedAnalysis: {
                perplexityIndicator: 'low',
                perplexityJustification: 'Error during analysis. Assume AI-like.',
                burstinessIndicator: 'low',
                burstinessJustification: 'Error during analysis. Assume AI-like.',
                patternAnalysis: 'Error during analysis. Assume AI-like.',
                identifiedPatterns: [],
                stylisticObservations: 'Error during analysis. Assume AI-like.'
            },
            suggestionsForImprovement: ['Review content manually with extreme scrutiny due to an error in AI analysis. Aggressively rewrite sections that seem unnatural or predictable.'],
        };
        return errorFallbackOutput;
    }
  }
);
    
