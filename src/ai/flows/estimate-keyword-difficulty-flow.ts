'use server';
/**
 * @fileOverview An AI agent for estimating keyword difficulty for SEO.
 *
 * - estimateKeywordDifficulty - A function that handles the estimation.
 * - EstimateKeywordDifficultyInput - The input type.
 * - EstimateKeywordDifficultyOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const EstimateKeywordDifficultyInputSchema = z.object({
  keyword: z.string().describe('The keyword to analyze for SEO difficulty.'),
});
export type EstimateKeywordDifficultyInput = z.infer<typeof EstimateKeywordDifficultyInputSchema>;

const EstimateKeywordDifficultyOutputSchema = z.object({
  difficultyScore: z
    .number()
    .min(0)
    .max(100)
    .describe('An estimated SEO difficulty score from 0 (very easy) to 100 (very difficult).'),
  justification: z
    .string()
    .describe('A brief explanation for the score, considering competition, search intent, and authority required to rank.'),
});
export type EstimateKeywordDifficultyOutput = z.infer<typeof EstimateKeywordDifficultyOutputSchema>;

export async function estimateKeywordDifficulty(
  input: EstimateKeywordDifficultyInput
): Promise<EstimateKeywordDifficultyOutput> {
  return estimateKeywordDifficultyFlow(input);
}

const estimateKeywordDifficultyPrompt = ai.definePrompt({
  name: 'estimateKeywordDifficultyPrompt',
  input: { schema: EstimateKeywordDifficultyInputSchema },
  output: { schema: EstimateKeywordDifficultyOutputSchema },
  config: { temperature: 0.2 },
  prompt: `You are an expert SEO analyst with years of experience using tools like Ahrefs and SEMrush. Your task is to estimate the keyword difficulty for a given term based on your deep understanding of the search landscape.

Keyword: {{{keyword}}}

Analyze the keyword and provide a keyword difficulty score from 0 to 100.
- **0-20 (Easy):** Low competition. Likely long-tail keywords, niche topics, or queries with low commercial intent where ranking is possible with well-structured content.
- **21-50 (Medium):** Moderate competition. Some established websites are targeting this, but there's room to rank with high-quality, comprehensive content and some domain authority.
- **51-80 (Hard):** Significant competition. The first page is populated by well-known, authoritative websites. Requires strong content, a good backlink profile, and high domain authority.
- **81-100 (Very Hard):** Dominated by major brands, news outlets, and sites with massive authority (like Wikipedia). Extremely difficult to rank for.

For your justification, briefly explain your reasoning. Consider factors like:
- The likely search intent (e.g., informational, transactional, navigational).
- The type and authority of domains you expect to see on the first SERP (Search Engine Results Page).
- The commercial value of the keyword (higher value often means more competition).

Your entire output must be a single JSON object that strictly follows the schema.`,
});

const estimateKeywordDifficultyFlow = ai.defineFlow(
  {
    name: 'estimateKeywordDifficultyFlow',
    inputSchema: EstimateKeywordDifficultyInputSchema,
    outputSchema: EstimateKeywordDifficultyOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('estimateKeywordDifficultyFlow', ({ model }) =>
        estimateKeywordDifficultyPrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return a valid keyword difficulty output.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in estimateKeywordDifficultyFlow:', error);
      throw new Error(`[estimateKeywordDifficultyFlow] Failed to estimate keyword difficulty. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
