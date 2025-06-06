// src/ai/flows/analyze-competitor-content.ts
'use server';

/**
 * @fileOverview Analyzes competitor blog content to identify strengths and weaknesses.
 *
 * - analyzeCompetitorContent - A function that handles the competitor content analysis process.
 * - AnalyzeCompetitorContentInput - The input type for the analyzeCompetitorContent function.
 * - AnalyzeCompetitorContentOutput - The return type for the analyzeCompetitorContent function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

import {fetchUrlContentTool} from '@/ai/tools/fetch-url-content-tool';

const AnalyzeCompetitorContentInputSchema = z.object({
  competitorUrl: z.string().describe('The URL of the competitor\'s blog content.'),
  userPageUrl: z
    .string()
    .optional()
    .describe('The URL of the user\'s own webpage for comparison.'),
});

export type AnalyzeCompetitorContentInput = z.infer<
  typeof AnalyzeCompetitorContentInputSchema
>;

const AnalyzeCompetitorContentOutputSchema = z.object({
  competitorStrengths: z.string().describe('List of competitor\'s strengths.'),
  improvementSuggestions: z
    .string()
    .describe('List of improvement suggestions for the user.'),
  competitorSummary: z
    .string()
    .optional()
    .describe('Summary of competitor\'s webpage.'),
  userPageSummary: z
    .string()
    .optional()
    .describe('Summary of user\'s webpage.'),
  fetchError: z
    .string()
    .optional()
    .describe('Any errors encountered while fetching URLs.'),
});

export type AnalyzeCompetitorContentOutput = z.infer<
  typeof AnalyzeCompetitorContentOutputSchema
>;

export async function analyzeCompetitorContent(
  input: AnalyzeCompetitorContentInput
): Promise<AnalyzeCompetitorContentOutput> {
  return analyzeCompetitorContentFlow(input);
}

const analyzeCompetitorContentPrompt = ai.definePrompt({
  name: 'analyzeCompetitorContentPrompt',
  input: {schema: AnalyzeCompetitorContentInputSchema},
  output: {schema: AnalyzeCompetitorContentOutputSchema},
  tools: [fetchUrlContentTool],
  prompt: `You are a marketing expert analyzing competitor content to provide insights and improvement suggestions.

  Analyze the competitor's content from the following URL:
  Competitor URL: {{{competitorUrl}}}

  {{#if userPageUrl}}
  Compare it with the user's content from the following URL:
  User URL: {{{userPageUrl}}}
  {{/if}}

  Based on your analysis, provide the competitor's strengths, improvement suggestions for the user, and summaries of both competitor and user pages (if available).

  Consider the following aspects:
  - Content quality and relevance
  - SEO optimization
  - User engagement
  - Overall effectiveness

  Output should be in the following JSON format:
  {
    "competitorStrengths": "List of competitor's strengths.",
    "improvementSuggestions": "List of improvement suggestions for the user.",
    "competitorSummary": "Summary of competitor's webpage.",
    "userPageSummary": "Summary of user's webpage.",
    "fetchError": "Any errors encountered while fetching URLs."
  }
  `,
});

const analyzeCompetitorContentFlow = ai.defineFlow(
  {
    name: 'analyzeCompetitorContentFlow',
    inputSchema: AnalyzeCompetitorContentInputSchema,
    outputSchema: AnalyzeCompetitorContentOutputSchema,
  },
  async input => {
    // Fetch content from URLs using the fetchUrlContentTool
    let competitorContent = '';
    let userContent = '';
    let fetchError = '';

    try {
      const competitorResult = await fetchUrlContentTool({
        url: input.competitorUrl,
      });
      competitorContent = competitorResult;
    } catch (error: any) {
      fetchError += `Error fetching competitor URL: ${error.message}. `;
    }

    if (input.userPageUrl) {
      try {
        const userResult = await fetchUrlContentTool({
          url: input.userPageUrl,
        });
        userContent = userResult;
      } catch (error: any) {
        fetchError += `Error fetching user URL: ${error.message}.`;
      }
    }

    // Call the prompt to analyze the content and generate insights
    const {output} = await analyzeCompetitorContentPrompt({
      ...input,
      competitorContent,
      userContent,
      fetchError,
    });

    return output!;
  }
);
