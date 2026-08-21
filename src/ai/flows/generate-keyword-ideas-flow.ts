
'use server';
/**
 * @fileOverview An AI agent for generating keyword ideas similar to Google Keyword Planner.
 *
 * - generateKeywordIdeas - A function that handles keyword idea generation.
 * - GenerateKeywordIdeasInput - The input type.
 * - GenerateKeywordIdeasOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const GenerateKeywordIdeasInputSchema = z.object({
  keyword: z.string().describe('The seed keyword to generate ideas from.'),
});
export type GenerateKeywordIdeasInput = z.infer<typeof GenerateKeywordIdeasInputSchema>;

const KeywordIdeaSchema = z.object({
  keyword: z.string().describe('A related keyword idea.'),
  avgMonthlySearches: z.string().describe('A string representing the estimated average monthly search volume range, e.g., "1K - 10K", "100 - 1K", "10M+".'),
  competition: z.enum(['Low', 'Medium', 'High']).describe('An estimation of the competition level for this keyword.'),
});

const GenerateKeywordIdeasOutputSchema = z.object({
  keywordIdeas: z.array(KeywordIdeaSchema).describe('A list of 10-15 keyword ideas with their metrics.'),
});
export type GenerateKeywordIdeasOutput = z.infer<typeof GenerateKeywordIdeasOutputSchema>;

export async function generateKeywordIdeas(
  input: GenerateKeywordIdeasInput
): Promise<GenerateKeywordIdeasOutput> {
  return generateKeywordIdeasFlow(input);
}

const generateKeywordIdeasPrompt = ai.definePrompt({
  name: 'generateKeywordIdeasPrompt',
  input: { schema: GenerateKeywordIdeasInputSchema },
  output: { schema: GenerateKeywordIdeasOutputSchema },
  config: { temperature: 0.5 },
  prompt: `You are an expert SEO analyst simulating Google Keyword Planner. For the given seed keyword, generate a list of 10-15 related keyword variations.

For each keyword idea, provide:
1.  'keyword': The keyword phrase itself.
2.  'avgMonthlySearches': An estimated monthly search volume range (e.g., "10-100", "100-1K", "1K-10K", "10K-100K", "100K-1M", "1M+").
3.  'competition': An estimated competition level ('Low', 'Medium', or 'High').

Seed Keyword: {{{keyword}}}

Base your estimations on your general knowledge of search trends. Return the result as a single JSON object with a 'keywordIdeas' array.
`,
});

const generateKeywordIdeasFlow = ai.defineFlow(
  {
    name: 'generateKeywordIdeasFlow',
    inputSchema: GenerateKeywordIdeasInputSchema,
    outputSchema: GenerateKeywordIdeasOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('generateKeywordIdeasFlow', ({ model }) =>
        generateKeywordIdeasPrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return a valid keyword ideas output.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in generateKeywordIdeasFlow:', error);
      throw new Error(`[generateKeywordIdeasFlow] Failed to generate keyword ideas. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
