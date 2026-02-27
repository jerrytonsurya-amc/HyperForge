
'use server';
/**
 * @fileOverview An AI agent for categorizing blog titles into buckets.
 *
 * - categorizeBlogTitles - A function that handles the categorization.
 * - CategorizeBlogTitlesInput - The input type.
 * - CategorizeBlogTitlesOutput - The return type.
 */

import { ai } from '@/ai/genkit';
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
  config: { temperature: 0.1 },
  prompt: `You are an expert content strategist. Analyze the following list of blog titles and group them into 3-5 high-level, logical categories.

Your task is to:
1.  Read all the titles.
2.  Identify the main themes or topics.
3.  Create broad category names for these themes (e.g., "Personal Finance", "Investment Strategies", "Insurance").
4.  Count how many titles fall into each category.
5.  Return the result as a JSON object containing an array of categories. Each category object must have a 'name' and a 'value' (the count).

Blog Titles:
---
{{#each titles}}
- {{{this}}}
{{/each}}
---

Your final output must be a single JSON object strictly adhering to the schema. Do not include any titles that don't fit into a clear category.`,
});

const categorizeBlogTitlesFlow = ai.defineFlow(
  {
    name: 'categorizeBlogTitlesFlow',
    inputSchema: CategorizeBlogTitlesInputSchema,
    outputSchema: CategorizeBlogTitlesOutputSchema,
  },
  async (input) => {
    try {
      const response = await categorizeTitlesPrompt(input);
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
