
'use server';
/**
 * @fileOverview An AI agent for assessing content characteristics to estimate human vs. AI origin, with extreme stringency.
 *
 * - assessContentCharacteristics - A function that handles the content assessment.
 * - AssessContentCharacteristicsInput - The input type for the function.
 * - AssessContentCharacteristicsOutput - The return type for the function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'genkit';

const AssessContentCharacteristicsInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content of the blog post to assess.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
  primaryKeyword: z.string().optional().describe('The primary keyword, for context on expected style.'),
});
export type AssessContentCharacteristicsInput = z.infer<typeof AssessContentCharacteristicsInputSchema>;

const DetailedAnalysisSchema = z.object({
  perplexityIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of text predictability. 'Low' perplexity (highly predictable text, common in AI writing) is a strong indicator of AI generation. 'High' perplexity suggests more human-like unpredictability."),
  perplexityJustification: z.string().describe("Reasoning for the perplexity assessment, noting specific examples of predictability or variability."),
  burstinessIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of sentence length and structure variation. 'Low' burstiness (uniform sentence structures, common in AI writing) is a strong indicator of AI generation. 'High' burstiness suggests more human-like sentence variety."),
  burstinessJustification: z.string().describe("Reasoning for the burstiness assessment, noting specific examples of uniformity or diversity in sentence construction."),
  patternAnalysis: z.string().describe("Notes on repetitive phrases, formality, structural tendencies, or other AI-like patterns observed. Be vigilant for common AI sentence starters, transitions, and lack of depth. Conversely, note unique human-like patterns."),
  identifiedPatterns: z.array(z.string()).optional().describe("Specific examples of repetitive or AI-like patterns found in the text, if any. Also list any uniquely human patterns if observed."),
  stylisticObservations: z.string().describe("Other relevant stylistic observations regarding tone, vocabulary, flow, and the presence or absence of human nuance that contribute to the authenticity assessment."),
});

export const AssessContentCharacteristicsOutputSchema = z.object({
  authenticityScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Estimated likelihood score (0-100) of the content being AI-generated. 0 suggests very human-like, 100 suggests very AI-like. Evaluate based on a balanced assessment of the factors below.'),
  overallAssessment: z.string().describe('A summary explaining the authenticity score, highlighting key findings based on the analysis of perplexity, burstiness, and observed patterns. Explain why the score was given.'),
  detailedAnalysis: DetailedAnalysisSchema,
  suggestionsForImprovement: z.array(z.string()).optional().describe('Actionable suggestions to make the text sound more human-like if it scores high on AI-generated indicators (e.g., > 60). Empty if content appears human-like or has mixed signals with no clear path for improvement.'),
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
  config: { temperature: 0.4 }, // Slightly increased temperature for more nuanced scoring
  prompt: `You are an AI Detection Specialist, a discerning linguistic analyst. Your primary function is to identify characteristics of AI-generated text versus human-written text. Provide a balanced assessment.

Analyze the provided HTML Content based on the principles of perplexity, burstiness, pattern recognition, and statistical textual analysis.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Authenticity Score (0-100)**: Provide a score reflecting the likelihood of AI generation.
    *   0-10: Appears almost certainly human-written. Exhibits profound linguistic variation, unique personal voice, deep original insights, natural idiomatic language, and high perplexity/burstiness.
    *   11-30: Strong human signals. Likely human-written with high originality, good perplexity/burstiness, and few, if any, AI-like patterns.
    *   31-50: Mixed signals or potentially well-edited AI. May show some human-like qualities but also some AI indicators (e.g., moderate predictability, some uniformity in sentence structure). Could also be human text that is very formal or structured.
    *   51-70: Likely AI-assisted or AI-generated with some human editing. Several AI indicators such as moderate to low perplexity or burstiness, or noticeable AI phrasing patterns.
    *   71-90: Very likely AI-generated. Shows multiple, clear indicators such as low perplexity, low burstiness, common AI sentence structures, repetitive transitions, generic statements, or lack of nuanced expression.
    *   91-100: Overwhelmingly AI-generated characteristics. Exhibits strong and pervasive patterns of predictability, uniformity, lack of nuanced expression, and textbook AI phrasing. Unedited LLM output often falls here.

2.  **Overall Assessment**: Summarize your reasoning for the authenticity score, directly linking it to your findings in the detailed analysis. Maintain a balanced and analytical tone. Explain *why* the score was given, referencing specific findings.

3.  **Detailed Analysis**: This section is CRUCIAL. Provide an objective analysis.
    *   **Perplexity**:
        *   'perplexityIndicator': Assess if the text has 'low', 'medium', or 'high' perplexity. 'Low' perplexity (highly predictable text, common in AI) is a strong signal of AI generation. 'High' perplexity suggests more human-like unpredictability.
        *   'perplexityJustification': Detail *why* the text's predictability (or lack thereof) contributes to the assessment, with specific examples.
    *   **Burstiness**:
        *   'burstinessIndicator': Assess if text has 'low', 'medium', or 'high' burstiness. 'Low' burstiness (uniform sentence lengths and structures, common in AI) is a strong signal of AI generation. 'High' burstiness suggests more human-like sentence variety.
        *   'burstinessJustification': Detail *why* the sentence structure variation (or lack thereof) contributes to the assessment, with specific examples.
    *   **Pattern Recognition**:
        *   'patternAnalysis': Describe:
            *   *Common AI patterns*: Overuse of certain transition words (e.g., 'Furthermore', 'Moreover', 'In addition', 'However', 'Therefore', 'It is important to note', 'In conclusion', 'Delving deeper'). Excessively formal or consistently neutral tone. Repetitive sentence starters. Generic, vague statements.
            *   *Human-like patterns*: Unique phrasing, personal anecdotes (if appropriate for context), idiosyncratic style, rhetorical questions, natural-sounding contractions, or humor.
        *   'identifiedPatterns': List specific examples of such patterns if found.
    *   **Stylistic Observations**: Focus on:
        *   **Vocabulary & Phrasing**: Is it rich and precise yet natural, or does it lean on common AI-preferred terms, overly simplistic language, or slightly awkward/unidiomatic phrasing? Does it show a unique voice?
        *   **Originality & Depth**: Does it present ideas freshly and with insight, or rehash common knowledge superficially?
        *   **Short Text Handling**: For very short texts (e.g., under 75 words), acknowledge that analysis is less definitive, but still assess based on observable characteristics.

4.  **Suggestions for Improvement**: If the content scores as significantly AI-generated (e.g., score > 60), provide 2-4 specific, actionable suggestions to make it sound more human-like. If it appears human-like or has mixed signals with no clear path for improvement (e.g., score <= 60), this can be empty or "Content exhibits a mix of characteristics; consider manual review for specific stylistic goals."

Your goal is to provide an informed estimate based on the textual evidence. Ensure your output strictly adheres to the JSON schema.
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
            authenticityScore: 75, // Adjusted fallback: still cautious but not extreme
            overallAssessment: 'AI model did not return a complete analysis. Detailed breakdown unavailable. Assess content carefully as AI characteristics could not be fully determined.',
            detailedAnalysis: {
                perplexityIndicator: 'medium', // Neutral default
                perplexityJustification: 'Default due to missing data from LLM. Assume medium perplexity.',
                burstinessIndicator: 'medium', // Neutral default
                burstinessJustification: 'Default due to missing data from LLM. Assume medium burstiness.',
                patternAnalysis: 'Default due to missing data from LLM. Assume presence of some common patterns.',
                identifiedPatterns: [],
                stylisticObservations: 'Default due to missing data from LLM. Assume a neutral style.'
            },
            suggestionsForImprovement: ['Review content manually with scrutiny as AI analysis was incomplete. Focus on diversifying sentence structure, vocabulary, and injecting unique insights if AI-like qualities are suspected.'],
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
            authenticityScore: 80, // Adjusted fallback
            overallAssessment: `Failed to assess content due to an error: ${detailMessage}. Treat content with caution, assuming a higher likelihood of AI generation. Assume AI-like characteristics for perplexity and burstiness.`,
            detailedAnalysis: {
                perplexityIndicator: 'low',
                perplexityJustification: 'Error during analysis. Assume low perplexity (AI-like).',
                burstinessIndicator: 'low',
                burstinessJustification: 'Error during analysis. Assume low burstiness (AI-like).',
                patternAnalysis: 'Error during analysis. Assume presence of AI patterns.',
                identifiedPatterns: [],
                stylisticObservations: 'Error during analysis. Assume lack of human nuance.'
            },
            suggestionsForImprovement: ['Review content manually with extreme scrutiny due to an error in AI analysis. Aggressively rewrite sections that seem unnatural or predictable.'],
        };
        return errorFallbackOutput;
    }
  }
);

    

    
