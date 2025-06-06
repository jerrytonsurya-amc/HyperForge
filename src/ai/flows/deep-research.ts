'use server';

/**
 * @fileOverview This file contains the Genkit flow for performing deep research.
 *
 * - deepResearch - A function that performs deep research based on a query and optional context file.
 * - DeepResearchInput - The input type for the deepResearch function.
 * - DeepResearchOutput - The return type for the deepResearch function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const DeepResearchInputSchema = z.object({
  query: z.string().describe('The research query.'),
  contextFile: z
    .string()
    .optional()
    .describe(
      'Optional file content (txt, xlsx, xls, csv, pdf, docx) for additional context.'
    ),
});
export type DeepResearchInput = z.infer<typeof DeepResearchInputSchema>;

const DeepResearchOutputSchema = z.object({
  answer: z
    .string()
    .describe('A comprehensive answer to the research query with cited sources.'),
});
export type DeepResearchOutput = z.infer<typeof DeepResearchOutputSchema>;

export async function deepResearch(input: DeepResearchInput): Promise<DeepResearchOutput> {
  return deepResearchFlow(input);
}

const prompt = ai.definePrompt({
  name: 'deepResearchPrompt',
  input: {schema: DeepResearchInputSchema},
  output: {schema: DeepResearchOutputSchema},
  prompt: `You are a research assistant. Your task is to provide comprehensive answers to user queries, citing your sources.

  User Query: {{{query}}}

  {{#if contextFile}}
  Additional Context (Content of uploaded file): {{{contextFile}}}
  {{/if}}
  `,
});

const deepResearchFlow = ai.defineFlow(
  {
    name: 'deepResearchFlow',
    inputSchema: DeepResearchInputSchema,
    outputSchema: DeepResearchOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
