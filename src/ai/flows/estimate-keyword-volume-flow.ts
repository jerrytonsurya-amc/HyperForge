
'use server';
/**
 * @fileOverview An AI agent for estimating keyword search volume.
 *
 * - estimateKeywordVolume - A function that handles the estimation.
 * - EstimateKeywordVolumeInput - The input type.
 * - EstimateKeywordVolumeOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const EstimateKeywordVolumeInputSchema = z.object({
  keyword: z.string().describe('The keyword to estimate volume for.'),
});
export type EstimateKeywordVolumeInput = z.infer<typeof EstimateKeywordVolumeInputSchema>;

const EstimateKeywordVolumeOutputSchema = z.object({
  estimatedMonthlySearches: z.number().describe('A numerical estimate of the average monthly searches for the keyword on Google.'),
  justification: z.string().describe('A brief explanation for the search volume estimate, considering factors like user intent, seasonality, and keyword popularity.'),
});
export type EstimateKeywordVolumeOutput = z.infer<typeof EstimateKeywordVolumeOutputSchema>;

export async function estimateKeywordVolume(input: EstimateKeywordVolumeInput): Promise<EstimateKeywordVolumeOutput> {
  return estimateKeywordVolumeFlow(input);
}

const estimateKeywordVolumePrompt = ai.definePrompt({
  name: 'estimateKeywordVolumePrompt',
  input: { schema: EstimateKeywordVolumeInputSchema },
  output: { schema: EstimateKeywordVolumeOutputSchema },
  config: { temperature: 0.2 },
  prompt: `You are an SEO expert with access to vast amounts of search trend data. Your task is to estimate the average monthly search volume for a given keyword on Google.

Keyword: {{{keyword}}}

Provide a single numerical estimate for the average monthly searches. Do not provide a range. Also, provide a brief justification for your estimate, considering factors like the keyword's commercial intent, seasonality, and general popularity.

Your entire output must be a single JSON object that strictly follows the schema.`,
});

const estimateKeywordVolumeFlow = ai.defineFlow(
  {
    name: 'estimateKeywordVolumeFlow',
    inputSchema: EstimateKeywordVolumeInputSchema,
    outputSchema: EstimateKeywordVolumeOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('estimateKeywordVolumeFlow', ({ model }) =>
        estimateKeywordVolumePrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return a valid volume estimate.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in estimateKeywordVolumeFlow:', error);
      throw new Error(`[estimateKeywordVolumeFlow] Failed to estimate volume. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
