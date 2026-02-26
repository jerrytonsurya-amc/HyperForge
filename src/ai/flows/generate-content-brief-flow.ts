
'use server';
/**
 * @fileOverview An AI agent for generating comprehensive content briefs.
 *
 * - generateContentBrief - A function that handles the brief generation process.
 * - GenerateContentBriefInput - The input type for the function.
 * - GenerateContentBriefOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';

const GenerateContentBriefInputSchema = z.object({
  topic: z.string().describe('The main topic of the article.'),
  primaryKeywords: z.string().describe('Comma-separated list of primary keywords to target.'),
  targetAudience: z.string().describe('A description of the target audience.'),
  contentLength: z.number().optional().describe('The desired content length in words.'),
  tone: z.string().optional().describe('The desired tone of the article (e.g., Casual, Professional, Humorous).'),
  purpose: z.string().optional().describe('The main purpose or goal of the article (e.g., Inform, Persuade, Entertain).'),
  competitorUrls: z.string().optional().describe('A string containing up to 3 competitor URLs, one per line.'),
});
export type GenerateContentBriefInput = z.infer<typeof GenerateContentBriefInputSchema>;

const GenerateContentBriefOutputSchema = z.object({
  titleSuggestions: z.array(z.string()).describe('3-5 compelling, SEO-friendly title suggestions.'),
  detailedContentOutline: z.string().describe('A full Markdown-formatted content structure with H2s, H3s, and bullet points for a logical flow.'),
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

const InternalBriefInputSchema = GenerateContentBriefInputSchema.extend({
    scrapedCompetitorContent: z.string().optional().describe('Combined text content scraped from competitor URLs for analysis.'),
});

export async function generateContentBrief(
  input: GenerateContentBriefInput
): Promise<GenerateContentBriefOutput> {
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
    output: { schema: GenerateContentBriefOutputSchema },
    prompt: `You are an expert content strategist and SEO specialist. Your task is to generate a comprehensive content brief based on the user's request.

**User Request:**
- Topic: {{{topic}}}
- Primary Keywords: {{{primaryKeywords}}}
- Target Audience: {{{targetAudience}}}
{{#if contentLength}}- Desired Length: Approximately {{{contentLength}}} words{{/if}}
{{#if tone}}- Tone: {{{tone}}}{{/if}}
{{#if purpose}}- Purpose: {{{purpose}}}{{/if}}

{{#if scrapedCompetitorContent}}
**Competitor Analysis:**
You MUST analyze the following content from top-ranking competitor articles. Identify common themes, content structures, successful heading patterns, and potential content gaps. Use these insights to create a *superior* brief designed to outrank them.
<competitor_content>
{{{scrapedCompetitorContent}}}
</competitor_content>
{{else}}
**Standard Brief Generation:**
Generate a comprehensive brief based on your expert knowledge of the topic.
{{/if}}

**Your Output MUST be a JSON object with the following structure:**

1.  **titleSuggestions**: Provide 3-5 compelling, SEO-friendly title suggestions.
2.  **suggestedPrimaryKeyword**: From the user's list, identify and return the single most important primary keyword.
3.  **suggestedSecondaryKeywords**: Suggest 3-5 highly relevant secondary and LSI keywords.
4.  **detailedContentOutline**: Create a full content outline in Markdown. It must be logical and comprehensive, using H2s for main sections and H3s for sub-points. Include bullet points under headings to specify what to cover. The goal is a clear roadmap for the writer.
5.  **keyTalkingPoints**: List crucial facts, statistics, arguments, or unique angles that absolutely must be included to make the article stand out.
6.  **seoRecommendations**: Provide actionable advice on keyword integration, internal linking, and other on-page SEO tactics.
7.  **faqSection**: Propose a list of 3-5 relevant "Frequently Asked Questions" with concise answers that could be added at the end of the article.

Analyze the user's request and competitor content (if provided) deeply to create a strategic, actionable, and high-quality brief that will set up a writer for success.
`,
});

const generateContentBriefFlow = ai.defineFlow(
    {
      name: 'generateContentBriefFlow',
      inputSchema: InternalBriefInputSchema,
      outputSchema: GenerateContentBriefOutputSchema,
    },
    async (input) => {
      try {
        const response = await briefGenerationPrompt(input);
        if (!response || !response.output) {
          throw new Error('AI model did not return a valid brief structure.');
        }
        return response.output;
      } catch (error: any) {
        console.error('Error in generateContentBriefFlow:', error);
        throw new Error(`[generateContentBriefFlow] Failed to generate content brief. Detail: ${error.message || 'Unknown error'}`);
      }
    }
);
