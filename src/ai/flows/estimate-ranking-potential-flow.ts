// EstimateRankingPotential.ts
'use server';

/**
 * @fileOverview Estimates the on-page SEO score of a blog post.
 *
 * - estimateRankingPotential - A function that handles the SEO score estimation process.
 * - EstimateRankingPotentialInput - The input type for the estimateRankingPotential function.
 * - EstimateRankingPotentialOutput - The return type for the estimateRankingPotential function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const EstimateRankingPotentialInputSchema = z.object({
  blogHtml: z.string().describe('The HTML content of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for the blog post.'),
  metaTitle: z.string().describe('The meta title of the blog post.'),
  metaDescription: z.string().describe('The meta description of the blog post.'),
  targetWordCount: z.number().describe('The target word count for the blog post.'),
});
export type EstimateRankingPotentialInput = z.infer<
  typeof EstimateRankingPotentialInputSchema
>;

const EstimateRankingPotentialOutputSchema = z.object({
  score: z.number().describe('The estimated SEO score (0-100).'),
  justification: z.string().describe('The justification for the score.'),
  positivePoints: z.array(z.string()).describe('Positive aspects of the blog.'),
  areasForImprovement: z
    .array(z.string())
    .describe('Areas where the blog can be improved.'),
});
export type EstimateRankingPotentialOutput = z.infer<
  typeof EstimateRankingPotentialOutputSchema
>;

export async function estimateRankingPotential(
  input: EstimateRankingPotentialInput
): Promise<EstimateRankingPotentialOutput> {
  return estimateRankingPotentialFlow(input);
}

const prompt = ai.definePrompt({
  name: 'estimateRankingPotentialPrompt',
  input: {schema: EstimateRankingPotentialInputSchema},
  output: {schema: EstimateRankingPotentialOutputSchema},
  prompt: `You are an SEO expert. Evaluate the on-page SEO of the following blog post.

Blog HTML: {{{blogHtml}}}
Primary Keyword: {{{primaryKeyword}}}
Meta Title: {{{metaTitle}}}
Meta Description: {{{metaDescription}}}
Target Word Count: {{{targetWordCount}}}

Provide an SEO score (0-100), a justification for the score, positive points, and areas for improvement.
`,
});

const estimateRankingPotentialFlow = ai.defineFlow(
  {
    name: 'estimateRankingPotentialFlow',
    inputSchema: EstimateRankingPotentialInputSchema,
    outputSchema: EstimateRankingPotentialOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
