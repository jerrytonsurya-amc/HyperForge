'use server';
/**
 * @fileOverview An AI agent for assessing content characteristics to estimate human vs. AI origin.
 *
 * - assessContentCharacteristics - A function that handles the content assessment.
 * - AssessContentCharacteristicsInput - The input type for the function.
 * - AssessContentCharacteristicsOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

export const AssessContentCharacteristicsInputSchema = z.object({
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

export const AssessContentCharacteristicsOutputSchema = z.object({
  authenticityScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Estimated likelihood score (0-100) of the content being AI-generated. 0 suggests very human-like, 100 suggests very AI-like.'),
  overallAssessment: z.string().describe('A summary explaining the authenticity score, highlighting key findings based on the analysis of perplexity, burstiness, and observed patterns.'),
  detailedAnalysis: DetailedAnalysisSchema,
  suggestionsForImprovement: z.array(z.string()).optional().describe('Actionable suggestions to make the text sound more human-like if it scores high on AI-generated indicators. Empty if content appears human-like.'),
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
  config: { temperature: 0.5 },
  prompt: `You are an expert linguistic analyst specializing in differentiating human-written content from AI-generated text.
Analyze the provided HTML Content based on the principles of perplexity, burstiness, pattern recognition, and statistical textual analysis.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Authenticity Score (0-100)**: Provide a score where 0 indicates text that is highly characteristic of human writing, and 100 indicates text that is highly characteristic of AI generation.
2.  **Overall Assessment**: Summarize your reasoning for the authenticity score.
3.  **Detailed Analysis**:
    *   **Perplexity**:
        *   'perplexityIndicator': Assess if the text has 'low', 'medium', or 'high' perplexity. Low perplexity (highly predictable text, common word choices, simple sentence structures) often suggests AI generation. High perplexity (less predictable, varied vocabulary, complex sentences) often suggests human writing.
        *   'perplexityJustification': Explain your reasoning.
    *   **Burstiness**:
        *   'burstinessIndicator': Assess if the text has 'low', 'medium', or 'high' burstiness. Low burstiness (uniform sentence lengths and structures) often suggests AI generation. High burstiness (varied sentence lengths and structures) often suggests human writing.
        *   'burstinessJustification': Explain your reasoning.
    *   **Pattern Recognition**:
        *   'patternAnalysis': Describe any observed patterns like repetitive phrases, overly formal/informal language for the context, common AI sentence starters (e.g., "In conclusion...", "Furthermore...", "It is important to note..."), unnatural transitions, or other structural tendencies indicative of AI.
        *   'identifiedPatterns': List a few specific examples of such patterns if found. If none, this can be empty.
    *   **Stylistic Observations**: Note any other stylistic elements (e.g., vocabulary choice, emotional tone, consistency, factual accuracy if discernible) that contribute to your assessment.
4.  **Suggestions for Improvement**: If the content seems AI-generated (e.g., score > 50), provide 2-3 actionable suggestions to make it sound more human (e.g., "Vary sentence structure more," "Incorporate more idiomatic expressions," "Break up long paragraphs"). If it appears human-like, this can be empty or a simple "Content appears human-like."

Focus on the characteristics of the text itself. Do not base your assessment on the topic or assumed knowledge of the author.
Ensure your output strictly adheres to the JSON schema provided for 'AssessContentCharacteristicsOutput'.
`,
});

const assessContentCharacteristicsFlow = ai.defineFlow(
  {
    name: 'assessContentCharacteristicsFlow',
    inputSchema: AssessContentCharacteristicsInputSchema,
    outputSchema: AssessContentCharacteristicsOutputSchema,
  },
  async (input) => {
    try {
      // Extract text from HTML for more focused analysis by the LLM if needed,
      // though the prompt asks for HTML and will need to be robust to it.
      // For this iteration, we pass HTML directly as per prompt.
      const response = await assessContentPrompt(input);
      if (!response || !response.output) {
        console.error('assessContentCharacteristicsFlow: LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output for content assessment.');
      }
      return {
        ...response.output,
        detailedAnalysis: response.output.detailedAnalysis || { // Ensure detailedAnalysis object exists
            perplexityIndicator: 'medium',
            perplexityJustification: 'Default due to missing data from LLM.',
            burstinessIndicator: 'medium',
            burstinessJustification: 'Default due to missing data from LLM.',
            patternAnalysis: 'Default due to missing data from LLM.',
            identifiedPatterns: [],
            stylisticObservations: 'Default due to missing data from LLM.'
        },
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
      throw new Error(`[assessContentCharacteristicsFlow] Failed to assess content. Detail: ${detailMessage}`);
    }
  }
);
