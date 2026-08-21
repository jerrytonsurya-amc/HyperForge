
'use server';
/**
 * @fileOverview An AI agent for generating blog topic ideas from a keyword.
 *
 * - generateTopicIdeas - A function that handles topic idea generation.
 * - GenerateTopicIdeasInput - The input type for the function.
 * - GenerateTopicIdeasOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const GenerateTopicIdeasInputSchema = z.object({
  keywords: z.string().describe('A keyword or comma-separated list of keywords to generate topic ideas from.'),
});
export type GenerateTopicIdeasInput = z.infer<typeof GenerateTopicIdeasInputSchema>;

const GenerateTopicIdeasOutputSchema = z.object({
  topics: z.array(z.string()).describe('A list of 5 to 10 engaging and relevant blog topic ideas based on the provided keywords.'),
});
export type GenerateTopicIdeasOutput = z.infer<typeof GenerateTopicIdeasOutputSchema>;

export async function generateTopicIdeas(
  input: GenerateTopicIdeasInput
): Promise<GenerateTopicIdeasOutput> {
  return generateTopicIdeasFlow(input);
}

const generateTopicIdeasPrompt = ai.definePrompt({
  name: 'generateTopicIdeasPrompt',
  input: { schema: GenerateTopicIdeasInputSchema },
  output: { schema: GenerateTopicIdeasOutputSchema },
  config: { temperature: 0.8 },
  prompt: `You are an expert content strategist and SEO specialist. Your task is to generate a list of compelling blog topic ideas based on a given set of keywords.

Generate between 5 and 10 unique and engaging blog post titles or main topics based on the following keywords:

Keywords: {{{keywords}}}

The topics should be interesting to a general audience, relevant to the keywords, and suitable for a blog post format. Focus on creating titles that are clickable and promise value to the reader.

Return the result as a single JSON object containing a 'topics' array.
`,
});

const generateTopicIdeasFlow = ai.defineFlow(
  {
    name: 'generateTopicIdeasFlow',
    inputSchema: GenerateTopicIdeasInputSchema,
    outputSchema: GenerateTopicIdeasOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('generateTopicIdeasFlow', ({ model }) =>
        generateTopicIdeasPrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return a valid topic ideas output.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in generateTopicIdeasFlow:', error);
      throw new Error(`[generateTopicIdeasFlow] Failed to generate topic ideas. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
