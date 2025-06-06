// src/ai/flows/generate-long-tail-keywords.ts
'use server';
/**
 * @fileOverview Generates long-tail keywords based on a root keyword.
 *
 * - generateLongTailKeywords - A function that generates long-tail keywords.
 * - GenerateLongTailKeywordsInput - The input type for the generateLongTailKeywords function.
 * - GenerateLongTailKeywordsOutput - The return type for the generateLongTailKeywords function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateLongTailKeywordsInputSchema = z.object({
  rootKeyword: z.string().describe('The root keyword to generate long-tail keywords from.'),
});
export type GenerateLongTailKeywordsInput = z.infer<typeof GenerateLongTailKeywordsInputSchema>;

const GenerateLongTailKeywordsOutputSchema = z.object({
  keywords: z
    .string()
    .describe(
      'A hierarchical tree structure of long-tail keywords, separated by newlines. The first line is the root keyword.'
    ),
});
export type GenerateLongTailKeywordsOutput = z.infer<typeof GenerateLongTailKeywordsOutputSchema>;

export async function generateLongTailKeywords(
  input: GenerateLongTailKeywordsInput
): Promise<GenerateLongTailKeywordsOutput> {
  return generateLongTailKeywordsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateLongTailKeywordsPrompt',
  input: {schema: GenerateLongTailKeywordsInputSchema},
  output: {schema: GenerateLongTailKeywordsOutputSchema},
  prompt: `You are an expert SEO keyword researcher.

  Generate a hierarchical tree structure of long-tail keywords based on the root keyword provided by the user.
  The first line is the root keyword.  The next line is the second level of keywords, indented by two spaces. The third level is indented by four spaces.

  Root keyword: {{{rootKeyword}}}`,
});

const generateLongTailKeywordsFlow = ai.defineFlow(
  {
    name: 'generateLongTailKeywordsFlow',
    inputSchema: GenerateLongTailKeywordsInputSchema,
    outputSchema: GenerateLongTailKeywordsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
