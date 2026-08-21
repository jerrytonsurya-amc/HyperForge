'use server';
/**
 * @fileOverview An AI agent for generating comprehensive content briefs.
 *
 * - generateContentBrief - A function that handles the brief generation process.
 * - GenerateContentBriefInput - The input type for the function.
 * - GenerateContentBriefOutput - The return type for a single brief object.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';

const GenerateContentBriefInputSchema = z.object({
  topic: z.string().describe('The main topic of the article.'),
  primaryKeywords: z.string().describe('Comma-separated list of primary keywords to target.'),
  targetAudience: z.string().describe('A description of the target audience.'),
  contentLength: z.coerce.number().int().positive().min(100).optional(),
  tone: z.string().optional(),
  purpose: z.string().optional(),
  competitorUrls: z.string().optional(),
});
export type GenerateContentBriefInput = z.infer<typeof GenerateContentBriefInputSchema>;

const GenerateContentBriefOutputSchema = z.object({
  titleSuggestions: z.array(z.string()).describe('3-5 compelling, SEO-friendly title suggestions.'),
  detailedContentOutline: z.string().describe('A plain text content structure with indentation for a logical flow.'),
  keyTalkingPoints: z.array(z.string()).describe('A list of crucial facts, arguments, or data points that must be included in the article.'),
  seoRecommendations: z.string().describe('Actionable advice on keyword integration, internal linking, and other on-page SEO tactics.'),
  faqSection: z.array(z.object({
    question: z.string(),
    answer: z.string(),
  })).describe('A list of 3-5 relevant frequently asked questions with concise answers.'),
  suggestedPrimaryKeyword: z.string().describe('The single most important primary keyword identified by the AI from the user\'s input.'),
  suggestedSecondaryKeywords: z.array(z.string()).describe('A list of 3-5 suggested secondary keywords.'),
});
export type GenerateContentBriefOutput = z.infer<typeof GenerateContentBriefOutputSchema>;

const MultipleBriefsOutputSchema = z.object({
    briefs: z.array(GenerateContentBriefOutputSchema).length(5).describe('An array of exactly 5 distinct content brief suggestions.')
});

const InternalBriefInputSchema = GenerateContentBriefInputSchema.extend({
    scrapedCompetitorContent: z.string().optional().describe('Combined text content scraped from competitor URLs for analysis.'),
});

export async function generateContentBrief(
  input: GenerateContentBriefInput
): Promise<z.infer<typeof MultipleBriefsOutputSchema>> {
  let accumulatedScrapedText = "";

  if (input.competitorUrls) {
      const urls = input.competitorUrls.split('\n').map(url => url.trim()).filter(Boolean).slice(0, 3);
      const fetchPromises = urls.map(async (url) => {
          try {
              const scrapeResult = await fetchUrlContent({ url });
              if (scrapeResult.htmlContent) {
                  let textContent = scrapeResult.htmlContent;
                  // Basic text extraction
                  textContent = textContent.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
                  textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
                  textContent = textContent.replace(/<[^>]*>/g, ' ');
                  textContent = textContent.replace(/\s\s+/g, ' ').trim();
                  if (textContent.length > 5000) { 
                      textContent = textContent.substring(0, 5000) + "... (content truncated)";
                  }
                  return `Content from ${url}:\n${textContent}\n\n`;
              }
              return `Failed to fetch content from ${url}: ${scrapeResult.error}\n\n`;
          } catch (e: any) {
              return `Error processing URL ${url}: ${e.message}\n\n`;
          }
      });
      const results = await Promise.all(fetchPromises);
      accumulatedScrapedText = results.join('');
  }

  const flowInput: z.infer<typeof InternalBriefInputSchema> = {
      ...input,
      scrapedCompetitorContent: accumulatedScrapedText.trim() || undefined,
  };
  
  return generateContentBriefFlow(flowInput);
}

const briefGenerationPrompt = ai.definePrompt({
    name: 'generateContentBriefPrompt',
    input: { schema: InternalBriefInputSchema },
    output: { schema: MultipleBriefsOutputSchema },
    prompt: `You are an expert content strategist and SEO specialist. Your task is to generate 5 distinct, comprehensive content brief variations based on the user's request.

**User Request:**
- Topic: {{{topic}}}
- Primary Keywords: {{{primaryKeywords}}}
- Target Audience: {{{targetAudience}}}
{{#if contentLength}}- Desired Length: Approximately {{{contentLength}}} words{{/if}}
{{#if tone}}- Tone: {{{tone}}}{{/if}}
{{#if purpose}}- Purpose: {{{purpose}}}{{/if}}

{{#if scrapedCompetitorContent}}
**Competitor Analysis:**
You MUST analyze the following content from top-ranking competitor articles. Identify common themes, content structures, successful heading patterns, and potential content gaps. Use these insights to create 5 *superior* and *varied* brief options designed to outrank them.
<competitor_content>
{{{scrapedCompetitorContent}}}
</competitor_content>
{{else}}
**Standard Brief Generation:**
Generate 5 distinct and comprehensive brief variations based on your expert knowledge of the topic. Each variation should explore a slightly different angle or structure.
{{/if}}

**Your Output MUST be a single JSON object with a "briefs" key. The value of "briefs" MUST be an array containing exactly 5 JSON objects, each with the following structure:**

1.  **titleSuggestions**: Provide 3-5 compelling, SEO-friendly title suggestions for this specific brief variation.
2.  **suggestedPrimaryKeyword**: From the user's list, identify and return the single most important primary keyword for this brief.
3.  **suggestedSecondaryKeywords**: Suggest 3-5 highly relevant secondary and LSI keywords for this brief.
4.  **detailedContentOutline**: Create a full content outline as plain text for this variation. Use indentation to create a hierarchy for sections and sub-points. Do not use any Markdown formatting like '##' or '*'.
5.  **keyTalkingPoints**: List crucial facts, statistics, arguments, or unique angles for this variation.
6.  **seoRecommendations**: Provide actionable advice for this variation.
7.  **faqSection**: Propose a list of 3-5 relevant "Frequently asked Questions" with concise answers for this variation.

Ensure each of the 5 briefs is a complete, high-quality, and actionable plan.
`,
});

const generateContentBriefFlow = ai.defineFlow(
    {
      name: 'generateContentBriefFlow',
      inputSchema: InternalBriefInputSchema,
      outputSchema: MultipleBriefsOutputSchema,
    },
    async (input) => {
      try {
        const response = await runWithAiRetry('generateContentBriefFlow', ({ model }) =>
          briefGenerationPrompt(input, { model })
        );
        if (!response || !response.output || !response.output.briefs || response.output.briefs.length < 5) {
          throw new Error('AI model did not return 5 valid brief structures.');
        }
        return response.output;
      } catch (error: any) {
        console.error('Error in generateContentBriefFlow:', error);
        throw new Error('[generateContentBriefFlow] Failed to generate content brief. Detail: ' + (error.message || 'Unknown error'));
      }
    }
);
