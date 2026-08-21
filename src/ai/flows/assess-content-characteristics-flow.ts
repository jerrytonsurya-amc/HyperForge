
'use server';
/**
 * @fileOverview An AI agent for assessing content characteristics to estimate human vs. AI origin, with extreme stringency.
 *
 * - assessContentCharacteristics - A function that handles the content assessment.
 * - AssessContentCharacteristicsInput - The input type for the function.
 * - AssessContentCharacteristicsOutput - The return type for the function.
 */

import {ai}from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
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

const AssessContentCharacteristicsOutputSchema = z.object({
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
  config: { temperature: 0.2 }, // Lower temperature for more deterministic analysis
  prompt: `You are an AI Detection Specialist, a discerning linguistic analyst. Your primary function is to identify characteristics of AI-generated text versus human-written text. Provide a balanced and critical assessment.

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
    *   0-10: Almost certainly human. Exhibits profound linguistic variation, a unique voice, and high perplexity/burstiness.
    *   11-30: Strong human signals. High originality, good perplexity/burstiness, and few AI-like patterns.
    *   31-50: Mixed signals. May show some human qualities but also some AI indicators (e.g., moderate predictability). Could be well-edited AI or very formal human text.
    *   51-70: Likely AI-assisted. Several AI indicators such as moderate to low perplexity or burstiness.
    *   71-90: Very likely AI-generated. Shows multiple, clear indicators like low perplexity, low burstiness, common AI sentence structures, and generic statements.
    *   91-100: Overwhelmingly AI-generated. Exhibits strong and pervasive patterns of predictability and uniformity.

2.  **Overall Assessment**: Summarize your reasoning for the authenticity score, directly linking it to your findings in the detailed analysis.

3.  **Detailed Analysis**: This section is CRUCIAL. Provide an objective analysis.
    *   **Perplexity**:
        *   'perplexityIndicator': Assess if the text has 'low', 'medium', or 'high' perplexity. 'Low' perplexity (highly predictable text) is a strong signal of AI generation.
        *   'perplexityJustification': Detail *why* the text's predictability (or lack thereof) contributes to the assessment, with specific examples.
    *   **Burstiness**:
        *   'burstinessIndicator': Assess if text has 'low', 'medium', or 'high' burstiness. 'Low' burstiness (uniform sentence lengths) is a strong signal of AI generation.
        *   'burstinessJustification': Detail *why* the sentence structure variation contributes to the assessment, with examples.
    *   **Pattern Recognition**:
        *   'patternAnalysis': Describe common AI patterns (e.g., overuse of transitions like 'Furthermore', 'Moreover', 'In conclusion'; generic statements) vs. human-like patterns (e.g., unique phrasing, personal anecdotes, rhetorical questions).
        *   'identifiedPatterns': List specific examples of any such patterns found.
    *   **Stylistic Observations**: Focus on vocabulary, originality, and depth. Does it show a unique voice or rehash common knowledge?

4.  **Suggestions for Improvement**: If the content scores as significantly AI-generated (score > 60), provide 2-4 specific, actionable suggestions. Otherwise, this can be empty.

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
      const response = await runWithAiRetry('assessContentCharacteristicsFlow', ({ model }) =>
        assessContentPrompt(input, { model })
      );

      // Zod parsing of the output is handled by `ai.definePrompt`. 
      // If the output is invalid or missing required fields like `detailedAnalysis`, it will throw.
      // Thus, we only need to check if the output object itself exists.
      if (!response || !response.output) {
        throw new Error('AI model did not return any output.');
      }

      // If we reach here, the output is valid according to the schema.
      return {
        ...response.output,
        suggestionsForImprovement: response.output.suggestionsForImprovement || [], // Ensure array exists
      };

    } catch (error: any) {
      // This single catch block now handles all errors, including Zod parsing failures.
      console.error('Error in assessContentCharacteristicsFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }

      // Return a single, consistent error fallback object to the client.
      const errorFallbackOutput: AssessContentCharacteristicsOutput = {
            authenticityScore: 80, // High score to indicate a problem
            overallAssessment: `Failed to assess content due to an error: ${detailMessage}. Treat content with caution, assuming a higher likelihood of AI generation.`,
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
