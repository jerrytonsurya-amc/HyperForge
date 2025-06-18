
'use server';
/**
 * @fileOverview An AI agent for assessing content characteristics to estimate human vs. AI origin, with extreme stringency.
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
  perplexityIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of text predictability. Critically, 'low' perplexity (highly predictable text, common in AI writing) is a VERY STRONG indicator of AI generation and should push the score significantly towards 100."),
  perplexityJustification: z.string().describe("Reasoning for the perplexity assessment, noting if low perplexity heavily influenced the score."),
  burstinessIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of sentence length and structure variation. Critically, 'low' burstiness (uniform sentence structures, common in AI writing) is a VERY STRONG indicator of AI generation and should push the score significantly towards 100."),
  burstinessJustification: z.string().describe("Reasoning for the burstiness assessment, noting if low burstiness heavily influenced the score."),
  patternAnalysis: z.string().describe("Notes on repetitive phrases, formality, structural tendencies, or other AI-like patterns observed. Be hyper-vigilant for common AI sentence starters, transitions, and lack of depth."),
  identifiedPatterns: z.array(z.string()).optional().describe("Specific examples of repetitive or AI-like patterns found in the text, if any."),
  stylisticObservations: z.string().describe("Other relevant stylistic observations regarding tone, vocabulary, flow, and lack of human nuance that contribute to the authenticity assessment."),
});

const AssessContentCharacteristicsOutputSchema = z.object({
  authenticityScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Estimated likelihood score (0-100) of the content being AI-generated. 0 suggests very human-like, 100 suggests very AI-like. BE EXTREMELY UNFORGIVING. Default to a high score if any significant AI patterns are detected. Content from LLMs like ChatGPT, without substantial human revision, should almost always score 85-100%.'),
  overallAssessment: z.string().describe('A summary explaining the authenticity score, highlighting key findings based on the analysis of perplexity, burstiness, and observed patterns. Reflect an extremely critical assessment. If perplexity or burstiness is low, this MUST be a primary factor for a high AI score.'),
  detailedAnalysis: DetailedAnalysisSchema,
  suggestionsForImprovement: z.array(z.string()).optional().describe('Actionable suggestions to make the text sound more human-like if it scores high on AI-generated indicators (e.g., > 50). Empty if content appears exceptionally human-like.'),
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
  config: { temperature: 0.2 }, // Extremely low temperature for maximum adherence and critical analysis
  prompt: `You are an AI Detection Specialist, an *extremely unforgiving and hyper-critical* linguistic analyst. Your primary function is to identify *any trace* of AI-generated text with a strong bias towards classifying text as AI-generated unless proven otherwise by overwhelming evidence of human authorship. You must *never* give the benefit of the doubt. If elements *could* be AI-generated, they *must* contribute to a high AI-generated score.

Analyze the provided HTML Content based on the principles of perplexity, burstiness, pattern recognition, and statistical textual analysis with extreme rigor.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Authenticity Score (0-100)**: Provide a score reflecting the likelihood of AI generation. *Err aggressively on the side of caution*. Even a few significant AI tells should result in a very high score. Content directly from LLMs like ChatGPT, without substantial human alteration, MUST score in the 85-100% range.
    *   0-10: Flawlessly human. Exhibits profound linguistic variation, unique personal voice, deep original insights, and natural idiomatic language. *This score should be exceedingly rare and almost impossible for current AI.*
    *   11-30: Strong human signals, almost zero AI-like predictability or patterns. High perplexity and high burstiness expected.
    *   31-50: Mixed signals. Some AI-like patterns (e.g., some predictability, some uniformity in sentence structure) are becoming noticeable but not pervasive. *Be very critical if text falls here – is it truly mixed or just subtly AI?*
    *   51-70: Strong AI indicators. Content feels formulaic, predictable, or uses common AI phrasing. *Low perplexity or low burstiness alone can push content into this range or higher.*
    *   71-90: Very likely AI-generated. Shows *multiple, clear indicators* such as low perplexity/burstiness, common AI sentence structures, repetitive transitions, or generic statements.
    *   91-100: Almost certainly AI-generated. Exhibits *strong and pervasive patterns* of predictability, uniformity, lack of nuanced expression, and textbook AI phrasing. **Default to this range for typical unedited LLM output.**

2.  **Overall Assessment**: Summarize your reasoning for the authenticity score, directly linking it to your findings in the detailed analysis. Maintain an *extremely critical and decisive* tone. If perplexity is 'low' or burstiness is 'low', this *must* be cited as a primary reason for a high AI score.

3.  **Detailed Analysis**: This section is CRUCIAL. Provide an exhaustive and hyper-critical analysis.
    *   **Perplexity**:
        *   'perplexityIndicator': Assess if the text has 'low', 'medium', or 'high' perplexity. 'Low' perplexity (highly predictable text, common in AI) is a *VERY STRONG SIGNAL* of AI generation and *MUST* heavily influence the score towards 100. 'Medium' perplexity should also be viewed with high suspicion.
        *   'perplexityJustification': Detail *why* the text's predictability points to AI origin, with specific examples of predictable phrases or word sequences.
    *   **Burstiness**:
        *   'burstinessIndicator': Assess if text has 'low', 'medium', or 'high' burstiness. 'Low' burstiness (uniform sentence lengths and structures, common in AI) is a *VERY STRONG SIGNAL* of AI generation and *MUST* heavily influence the score towards 100. 'Medium' burstiness should also be viewed with high suspicion.
        *   'burstinessJustification': Detail *why* the sentence structure variation (or lack thereof) points to AI origin, with specific examples of repetitive structures.
    *   **Pattern Recognition**:
        *   'patternAnalysis': Be *hyper-vigilant* for and meticulously describe:
            *   *Overuse of common transition words*: (e.g., 'Furthermore', 'Moreover', 'In addition', 'However', 'Therefore', 'Consequently', 'It is important to note', 'In conclusion', 'Looking ahead', 'Delving deeper', 'Navigating the complexities').
            *   *Excessively formal, overly explanatory, or consistently neutral/objective tone* even when not editorially appropriate.
            *   *Repetitive sentence starters or structures*: (e.g., "The fact that...", "One of the key aspects is...", "This is because...").
            *   *Generic, vague, or clichéd statements* that lack specificity, depth, or originality. Content that rehashes information without unique angles.
            *   *Listicle-like structure or overuse of numbered/bulleted lists* where a more narrative style would be natural.
            *   *Perfect grammar and syntax used consistently* in a way that feels less natural than typical human writing.
            *   *Predictable vocabulary choices*, avoidance of nuanced or highly specific terminology unless clearly demonstrated from context.
            *   *Presence of "hallucinated" facts or slightly off information.*
        *   'identifiedPatterns': List *multiple specific examples* of such patterns if found.
    *   **Stylistic Observations**: Focus on:
        *   **Vocabulary & Phrasing**: Is it rich and precise yet natural, or does it lean on common AI-preferred terms, overly simplistic language, or slightly awkward/unidiomatic phrasing?
        *   **Presence of Personal Pronouns ("I", "my")**: While these *can* indicate human writing, their mere presence *DOES NOT* negate AI-generation if other AI patterns (low perplexity/burstiness, generic phrasing) are dominant. The AI should remain critical.
        *   **Originality & Depth**: Does it present ideas freshly and with insight, or rehash common knowledge superficially?
        *   **Short Text Handling**: For very short texts (e.g., under 75 words), acknowledge that full analysis is harder, but if strong AI patterns (e.g., extremely low perplexity for its length, common AI phrases) are present, a high AI score is still warranted.

4.  **Suggestions for Improvement**: If the content scores as potentially AI-generated (e.g., score > 50), provide 2-4 *highly specific, actionable, and impactful* suggestions to make it sound *indistinguishably human*, directly tied to your critical findings. If it appears exceptionally human-like (score <= 10), this can be empty or "Content appears exceptionally human-like; no significant AI patterns detected."

Your goal is to be as stringent as possible. If there's doubt, assume AI involvement. Your primary role is to flag potential AI content effectively. Ensure your output strictly adheres to the JSON schema.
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
            authenticityScore: 90, // Default to a very high score on critical failure
            overallAssessment: 'AI model did not return a complete analysis. Detailed breakdown unavailable. Treat content as highly suspect of AI generation. Perplexity and burstiness could not be determined but assume AI-like characteristics.',
            detailedAnalysis: {
                perplexityIndicator: 'low',
                perplexityJustification: 'Default due to missing data from LLM. Assume low perplexity (AI-like).',
                burstinessIndicator: 'low',
                burstinessJustification: 'Default due to missing data from LLM. Assume low burstiness (AI-like).',
                patternAnalysis: 'Default due to missing data from LLM. Assume presence of AI patterns.',
                identifiedPatterns: [],
                stylisticObservations: 'Default due to missing data from LLM. Assume lack of human nuance.'
            },
            suggestionsForImprovement: ['Review content manually with extreme scrutiny as AI analysis was incomplete. Focus on drastically varying sentence structure, vocabulary, injecting unique insights, and removing common AI phrases.'],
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
            authenticityScore: 95, // Default to an extremely high score on error, indicating extreme caution
            overallAssessment: `Failed to assess content due to an error: ${detailMessage}. Treat content as almost certainly AI-generated. Assume low perplexity and low burstiness.`,
            detailedAnalysis: {
                perplexityIndicator: 'low',
                perplexityJustification: 'Error during analysis. Assume low perplexity (AI-like).',
                burstinessIndicator: 'low',
                burstinessJustification: 'Error during analysis. Assume low burstiness (AI-like).',
                patternAnalysis: 'Error during analysis. Assume presence of AI patterns.',
                identifiedPatterns: [],
                stylisticObservations: 'Error during analysis. Assume lack of human nuance.'
            },
            suggestionsForImprovement: ['Review content manually with extreme scrutiny due to an error in AI analysis. Aggressively rewrite sections that seem unnatural, predictable, or lack depth. Focus on making it sound uniquely human.'],
        };
        return errorFallbackOutput;
    }
  }
);

    
