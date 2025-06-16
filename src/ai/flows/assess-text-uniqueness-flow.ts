
'use server';
/**
 * @fileOverview An AI agent for assessing text uniqueness.
 *
 * - assessTextUniqueness - A function that handles the text uniqueness assessment.
 * - AssessTextUniquenessInput - The input type for the function.
 * - AssessTextUniquenessOutput - The return type for the function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'genkit';

export const AssessTextUniquenessInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content of the blog post to assess for uniqueness.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
});
export type AssessTextUniquenessInput = z.infer<typeof AssessTextUniquenessInputSchema>;

export const AssessTextUniquenessOutputSchema = z.object({
  uniquenessScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Estimated uniqueness score (0-100). 100 suggests highly unique phrasing and structure based on common patterns, 0 suggests very common or potentially unoriginal-sounding text. This is NOT a plagiarism score against a live web index.'),
  assessmentSummary: z.string().describe('A summary explaining the uniqueness score, highlighting key findings based on the analysis of phrasing, structure, and commonality.'),
  potentiallyUnoriginalSegments: z.array(z.string()).optional().describe('Specific short quotes from the input text that the AI flags as sounding very common, cliché, or potentially unoriginal based on its training data. Empty if no specific segments are flagged.'),
  suggestionsForUniqueness: z.array(z.string()).optional().describe('Actionable suggestions to make the text sound more unique if it scores low. Empty if content appears highly unique.'),
});
export type AssessTextUniquenessOutput = z.infer<typeof AssessTextUniquenessOutputSchema>;

export async function assessTextUniqueness(
  input: AssessTextUniquenessInput
): Promise<AssessTextUniquenessOutput> {
  return assessTextUniquenessFlow(input);
}

const assessUniquenessPrompt = ai.definePrompt({
  name: 'assessTextUniquenessPrompt',
  input: {schema: AssessTextUniquenessInputSchema},
  output: {schema: AssessTextUniquenessOutputSchema},
  config: { temperature: 0.4 },
  prompt: `You are an expert linguistic analyst specializing in assessing the uniqueness of written content.
Analyze the provided HTML Content based on common phrasings, clichés, sentence structures, and general knowledge. Your goal is to estimate how unique the text sounds.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Uniqueness Score (0-100)**: Provide a score where 100 indicates text that is highly unique in its phrasing and structure, and 0 indicates text that sounds very common, generic, or potentially unoriginal (like boilerplate or common knowledge statements). This is an estimation based on linguistic patterns, NOT a plagiarism check against a live web index.
2.  **Assessment Summary**: Summarize your reasoning for the uniqueness score.
3.  **Potentially Unoriginal Segments**: Identify and list a few specific short quotes (5-15 words) from the input text that sound very common, cliché, or like they might be found in many other places. If the text is highly original, this array can be empty.
4.  **Suggestions for Uniqueness**: If the content has a low uniqueness score (e.g., below 70), provide 2-3 actionable suggestions to make it sound more original (e.g., "Rephrase common idioms," "Vary sentence starters," "Add more specific examples or data"). If it appears highly unique, this can be empty or a simple "Content appears highly unique."

Focus on the linguistic characteristics of the text itself.
Ensure your output strictly adheres to the JSON schema provided for 'AssessTextUniquenessOutputSchema'.
`,
});

const assessTextUniquenessFlow = ai.defineFlow(
  {
    name: 'assessTextUniquenessFlow',
    inputSchema: AssessTextUniquenessInputSchema,
    outputSchema: AssessTextUniquenessOutputSchema,
  },
  async (input) => {
    try {
      const response = await assessUniquenessPrompt(input);
      if (!response || !response.output) {
        console.error('assessTextUniquenessFlow: LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output for text uniqueness assessment.');
      }
      return {
        ...response.output,
        potentiallyUnoriginalSegments: response.output.potentiallyUnoriginalSegments || [],
        suggestionsForUniqueness: response.output.suggestionsForUniqueness || [],
      };
    } catch (error: any) {
      console.error('Error in assessTextUniquenessFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      throw new Error(`[assessTextUniquenessFlow] Failed to assess text uniqueness. Detail: ${detailMessage}`);
    }
  }
);

    