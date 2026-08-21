
'use server';
/**
 * @fileOverview An AI agent for generating blog topic ideas with traffic estimations for a given keyword.
 *
 * - generateKeywordTopicIdeas - A function that handles the topic idea generation.
 * - GenerateKeywordTopicIdeasInput - The input type.
 * - GenerateKeywordTopicIdeasOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const GenerateKeywordTopicIdeasInputSchema = z.object({
  keyword: z.string().describe('The keyword to generate topic ideas for.'),
});
export type GenerateKeywordTopicIdeasInput = z.infer<typeof GenerateKeywordTopicIdeasInputSchema>;

const TopicIdeaSchema = z.object({
  title: z.string().describe('A compelling, SEO-friendly blog post title.'),
  estimatedTraffic: z.string().describe('A string representing the estimated potential monthly traffic for this specific topic, e.g., "1k - 2.5k" or "Low" or "High".'),
});

const GenerateKeywordTopicIdeasOutputSchema = z.object({
  topicIdeas: z.array(TopicIdeaSchema).describe('A list of 5-7 blog topic ideas with estimated traffic.'),
});
export type GenerateKeywordTopicIdeasOutput = z.infer<typeof GenerateKeywordTopicIdeasOutputSchema>;

export async function generateKeywordTopicIdeas(
  input: GenerateKeywordTopicIdeasInput
): Promise<GenerateKeywordTopicIdeasOutput> {
  return generateKeywordTopicIdeasFlow(input);
}

const generateKeywordTopicIdeasPrompt = ai.definePrompt({
  name: 'generateKeywordTopicIdeasPrompt',
  input: { schema: GenerateKeywordTopicIdeasInputSchema },
  output: { schema: GenerateKeywordTopicIdeasOutputSchema },
  config: { temperature: 0.7 },
  prompt: `You are an expert SEO content strategist. For the given keyword, generate 5-7 compelling, click-worthy blog post titles that target different user intents (e.g., informational, transactional, comparison).

For each title, also provide a realistic estimation of the potential monthly traffic a well-written article on that topic could attract. The traffic estimation should be a string, like "Low (< 500)", "Medium (500 - 2k)", "High (2k - 10k)", or a range like "1.5k - 3k".

Keyword: {{{keyword}}}

Return the result as a single JSON object with a 'topicIdeas' array.
`,
});

const generateKeywordTopicIdeasFlow = ai.defineFlow(
  {
    name: 'generateKeywordTopicIdeasFlow',
    inputSchema: GenerateKeywordTopicIdeasInputSchema,
    outputSchema: GenerateKeywordTopicIdeasOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('generateKeywordTopicIdeasFlow', ({ model }) =>
        generateKeywordTopicIdeasPrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return a valid topic ideas output.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in generateKeywordTopicIdeasFlow:', error);
      throw new Error(`[generateKeywordTopicIdeasFlow] Failed to generate topic ideas. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
