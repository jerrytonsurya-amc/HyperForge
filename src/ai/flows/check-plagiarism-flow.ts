
'use server';
/**
 * @fileOverview An AI agent for estimating plagiarism risk in text.
 *
 * - checkPlagiarism - A function that handles the plagiarism risk assessment.
 * - CheckPlagiarismInput - The input type for the function.
 * - CheckPlagiarismOutput - The return type for the function.
 */

import {ai}from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import {z}from 'genkit';

// Schemas are not exported as per 'use server' constraints
const CheckPlagiarismInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content of the blog post to assess for plagiarism risk.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
});
export type CheckPlagiarismInput = z.infer<typeof CheckPlagiarismInputSchema>;

const CheckPlagiarismOutputSchema = z.object({
  plagiarismScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Estimated plagiarism risk score (0-100). 0 suggests low risk of being unoriginal/copied, 100 suggests high risk based on common patterns and known sources in training data. This is NOT a definitive check against a live web index.'),
  assessmentSummary: z.string().describe('A summary explaining the plagiarism risk score, highlighting key findings.'),
  flaggedSegments: z.array(z.string()).optional().describe('Specific short quotes from the input text that the AI flags as highly likely to be unoriginal or copied from common sources within its training data. Empty if no specific segments are flagged.'),
  suggestionsForOriginality: z.array(z.string()).optional().describe('Actionable suggestions to make the text more original if it scores high on plagiarism risk. Empty if content appears to have low risk.'),
});
export type CheckPlagiarismOutput = z.infer<typeof CheckPlagiarismOutputSchema>;

export async function checkPlagiarism(
  input: CheckPlagiarismInput
): Promise<CheckPlagiarismOutput> {
  return checkPlagiarismFlow(input);
}

const checkPlagiarismPrompt = ai.definePrompt({
  name: 'checkPlagiarismPrompt',
  input: {schema: CheckPlagiarismInputSchema},
  output: {schema: CheckPlagiarismOutputSchema},
  config: { temperature: 0.3 }, // Lower temperature for more factual/less creative assessment
  prompt: `You are an AI assistant helping to identify potential plagiarism.
Analyze the provided HTML Content. Your goal is to estimate the risk that the text contains segments that are unoriginal or copied from common sources, based on your training data. This is NOT a definitive check against a live web index.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Plagiarism Risk Score (0-100)**: Provide a score where 0 indicates a low risk of the text being unoriginal/copied, and 100 indicates a high risk. Base this on common phrases, sentence structures, and known public information in your training data.
2.  **Assessment Summary**: Summarize your reasoning for the plagiarism risk score.
3.  **Flagged Segments**: Identify and list a few specific short quotes (5-15 words) from the input text that seem highly likely to be unoriginal or directly copied from common sources you are aware of. If the text seems original, this array can be empty.
4.  **Suggestions for Originality**: If the content has a high plagiarism risk score (e.g., above 30), provide 2-3 actionable suggestions to make it more original and reduce the risk (e.g., "Rephrase this common saying," "Cite this factual statement if it's not common knowledge," "Ensure this section is your own wording"). If it appears to have low risk, this can be empty.

Focus on identifying text that is not just common, but potentially copied or overly reliant on uncredited sources.
Ensure your output strictly adheres to the JSON schema provided for 'CheckPlagiarismOutputSchema'.
`,
});

const checkPlagiarismFlow = ai.defineFlow(
  {
    name: 'checkPlagiarismFlow',
    inputSchema: CheckPlagiarismInputSchema,
    outputSchema: CheckPlagiarismOutputSchema,
  },
  async (input): Promise<CheckPlagiarismOutput> => {
    try {
      const response = await runWithAiRetry('checkPlagiarismFlow', ({ model }) =>
        checkPlagiarismPrompt(input, { model })
      );
      if (!response || !response.output) {
        console.error('checkPlagiarismFlow: LLM did not return a valid output structure.');
        return {
          plagiarismScore: 50,
          assessmentSummary: 'AI model did not return a valid response during the plagiarism check.',
          flaggedSegments: [],
          suggestionsForOriginality: ['Could not perform check due to an AI model error. Please try again.'],
        };
      }
      return {
        ...response.output,
        flaggedSegments: response.output.flaggedSegments || [],
        suggestionsForOriginality: response.output.suggestionsForOriginality || [],
      };
    } catch (error: any) {
      console.error('Error in checkPlagiarismFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      
      return {
        plagiarismScore: 50, // Default to a neutral score on error
        assessmentSummary: `Failed to check plagiarism due to a server error: ${detailMessage}`,
        flaggedSegments: [],
        suggestionsForOriginality: ['The plagiarism check could not be completed due to an internal error.'],
      };
    }
  }
);
