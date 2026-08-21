
'use server';
/**
 * @fileOverview An AI agent for categorizing blog titles into buckets.
 *
 * - categorizeBlogTitles - A function that handles the categorization.
 * - CategorizeBlogTitlesInput - The input type.
 * - CategorizeBlogTitlesOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const CategorizeBlogTitlesInputSchema = z.object({
  titles: z.array(z.string()).describe('A list of blog titles to categorize.'),
});
export type CategorizeBlogTitlesInput = z.infer<typeof CategorizeBlogTitlesInputSchema>;

const CategorySchema = z.object({
  name: z.string().describe('The name of the category.'),
  value: z.number().describe('The number of articles in this category.'),
});

const CategorizeBlogTitlesOutputSchema = z.object({
    categories: z.array(CategorySchema).describe('An array of categories with their respective article counts.'),
});
export type CategorizeBlogTitlesOutput = z.infer<typeof CategorizeBlogTitlesOutputSchema>;

export async function categorizeBlogTitles(
  input: CategorizeBlogTitlesInput
): Promise<CategorizeBlogTitlesOutput> {
  return categorizeBlogTitlesFlow(input);
}

const categorizeTitlesPrompt = ai.definePrompt({
  name: 'categorizeBlogTitlesPrompt',
  input: { schema: CategorizeBlogTitlesInputSchema },
  output: { schema: CategorizeBlogTitlesOutputSchema },
  config: { temperature: 0.4 },
  prompt: `You are an expert content strategist. Your task is to analyze a list of blog titles and categorize them into relevant topics.

For the given list of titles:
1.  Read through all the titles carefully.
2.  Identify common themes and group the titles based on these themes.
3.  Create a concise, descriptive name for each category you identify (e.g., "Investment Strategies", "Loan Information", "Credit Scores", "Market Analysis").
4.  Count the number of titles that fall into each category.
5.  Return the result as a single JSON object. The object should contain a 'categories' array. Each object in the array must have a 'name' (the category name) and a 'value' (the number of titles in that category).

It is crucial that you categorize every title provided.

Blog Titles:
---
{{#each titles}}
- {{{this}}}
{{/each}}
---

Your final output must be a single JSON object strictly adhering to the schema.`,
});

const categorizeBlogTitlesFlow = ai.defineFlow(
  {
    name: 'categorizeBlogTitlesFlow',
    inputSchema: CategorizeBlogTitlesInputSchema,
    outputSchema: CategorizeBlogTitlesOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('categorizeBlogTitlesFlow', ({ model }) =>
        categorizeTitlesPrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return a valid category output.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in categorizeBlogTitlesFlow:', error);
      throw new Error(`[categorizeBlogTitlesFlow] Failed to categorize titles. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
