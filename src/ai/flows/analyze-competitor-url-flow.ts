
'use server';
/**
 * @fileOverview Analyzes a competitor's URL for AI content percentage and on-page SEO score.
 *
 * - analyzeCompetitorUrl - A function that orchestrates the analysis.
 * - AnalyzeCompetitorUrlInput - The input type for the function.
 * - AnalyzeCompetitorUrlOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';

// Import schemas directly from their source files
import {
  AssessContentCharacteristicsOutputSchema,
  type AssessContentCharacteristicsInput,
  type AssessContentCharacteristicsOutput,
} from './assess-content-characteristics-flow';
import {
  EstimateRankingPotentialOutputSchema,
  type EstimateRankingPotentialInput,
  type EstimateRankingPotentialOutput,
} from './estimate-ranking-potential-flow';

// == Main Input and Output Schemas for THIS flow ==
const AnalyzeCompetitorUrlInputSchema = z.object({
  url: z.string().url('Please provide a valid URL.'),
});
export type AnalyzeCompetitorUrlInput = z.infer<typeof AnalyzeCompetitorUrlInputSchema>;

// This is the properly typed output for external consumption
export type AnalyzeCompetitorUrlOutput = {
  aiAnalysis?: AssessContentCharacteristicsOutput;
  seoAnalysis?: EstimateRankingPotentialOutput;
  scrapedData?: {
    title: string;
    metaDescription: string;
    wordCount: number;
  };
  error?: string;
  url: string;
};

// The flow's internal schema remains generic to prevent load-time errors
const InternalFlowOutputSchema = z.object({
  aiAnalysis: z.any().optional(),
  seoAnalysis: z.any().optional(),
  scrapedData: z.object({
      title: z.string(),
      metaDescription: z.string(),
      wordCount: z.number(),
  }).optional(),
  error: z.string().optional(),
  url: z.string().url(),
});

// == Copied Prompts from sub-flows ==

const assessContentPrompt = ai.definePrompt({
  name: 'assessContentCharacteristicsPrompt',
  input: {schema: z.object({
    htmlContent: z.string(),
    blogTitle: z.string().optional(),
    primaryKeyword: z.string().optional(),
  })},
  output: {schema: AssessContentCharacteristicsOutputSchema},
  config: { temperature: 0.4 },
  prompt: `You are an AI Detection Specialist. Analyze the provided HTML Content for AI-generated characteristics.
Context:
Blog Title: {{{blogTitle}}}
Primary Keyword: {{{primaryKeyword}}}
HTML Content: <content>{{{htmlContent}}}</content>
Provide an 'authenticityScore' (0-100, where 100 is high AI likelihood), an 'overallAssessment', and a 'detailedAnalysis' of perplexity, burstiness, and patterns. Adhere strictly to the JSON output schema.`,
});

const estimateRankingPotentialPromptObj = ai.definePrompt({
  name: 'estimateRankingPotentialPrompt',
  input: {schema: z.object({
    blogHtml: z.string(),
    primaryKeyword: z.string(),
    metaTitle: z.string(),
    metaDescription: z.string(),
    targetWordCount: z.number(),
  })},
  output: {schema: EstimateRankingPotentialOutputSchema},
  prompt: `You are an SEO expert. Evaluate the on-page SEO of the blog.
Primary Keyword: {{{primaryKeyword}}}
Meta Title: {{{metaTitle}}}
Meta Description: {{{metaDescription}}}
Target Word Count: {{{targetWordCount}}}
Blog HTML: {{{blogHtml}}}
Provide an SEO 'score' (0-100), a 'justification', 'positivePoints', and 'areasForImprovement'.`,
});


// == Helper function for this file ==
const extractPageData = (html: string) => {
  let title = html.match(/<title>(.*?)<\/title>/i)?.[1] || 'No Title Found';
  if (title === 'No Title Found' || title.length > 100) {
      const h1Match = html.match(/<h1[^>]*>(.*?)<\/h1>/i);
      if (h1Match?.[1]) {
          title = h1Match[1].replace(/<[^>]+>/g, '').trim();
      }
  }
  let metaDescription = html.match(/<meta\s+name=["']description["']\s+content=["'](.*?)["']/i)?.[1] || 'No Meta Description Found';
  const bodyText = html
      .replace(/<head[^>]*>[\s\S]*?<\/head>/i, " ")
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  if (metaDescription === 'No Meta Description Found' && bodyText.length > 0) {
      metaDescription = bodyText.substring(0, 160) + '...';
  }
  const wordCount = bodyText.split(/\s+/).filter(Boolean).length;
  return { title, metaDescription, wordCount: wordCount > 0 ? wordCount : 500 };
};


// == Main exported function and the flow it wraps ==
export async function analyzeCompetitorUrl(
  input: AnalyzeCompetitorUrlInput
): Promise<AnalyzeCompetitorUrlOutput> {
  return analyzeCompetitorUrlFlow(input);
}

const analyzeCompetitorUrlFlow = ai.defineFlow(
  {
    name: 'analyzeCompetitorUrlFlow',
    inputSchema: AnalyzeCompetitorUrlInputSchema,
    outputSchema: InternalFlowOutputSchema,
  },
  async ({ url }): Promise<AnalyzeCompetitorUrlOutput> => {
    try {
      const scrapeResult = await fetchUrlContent({ url });
      if (scrapeResult.error || !scrapeResult.htmlContent) {
        return { url, error: `Failed to scrape the URL: ${scrapeResult.error || 'No content found.'}` };
      }
      const htmlContent = scrapeResult.htmlContent;
      const { title, metaDescription, wordCount } = extractPageData(htmlContent);
      const scrapedData = { title, metaDescription, wordCount };

      const aiAnalysisInput: AssessContentCharacteristicsInput = {
        htmlContent: htmlContent,
        blogTitle: title,
      };

      const seoAnalysisInput: EstimateRankingPotentialInput = {
        blogHtml: htmlContent,
        primaryKeyword: title,
        metaTitle: title,
        metaDescription: metaDescription,
        targetWordCount: wordCount,
      };

      // Run analyses in parallel by calling the prompts directly
      const [aiResult, seoResult] = await Promise.allSettled([
        assessContentPrompt(aiAnalysisInput),
        estimateRankingPotentialPromptObj(seoAnalysisInput),
      ]);

      const aiAnalysis = aiResult.status === 'fulfilled' ? aiResult.value.output : undefined;
      const seoAnalysis = seoResult.status === 'fulfilled' ? seoResult.value.output : undefined;

      if (aiResult.status === 'rejected') {
          console.error(`[analyzeCompetitorUrlFlow] AI analysis failed for ${url}:`, aiResult.reason);
      }
      if (seoResult.status === 'rejected') {
          console.error(`[analyzeCompetitorUrlFlow] SEO analysis failed for ${url}:`, seoResult.reason);
      }

      const finalOutput: AnalyzeCompetitorUrlOutput = {
        url,
        aiAnalysis,
        seoAnalysis,
        scrapedData,
        error: !aiAnalysis && !seoAnalysis ? 'Both AI and SEO analysis failed.' : undefined,
      };
      
      return finalOutput;

    } catch (error: any) {
      console.error(`[analyzeCompetitorUrlFlow] Unexpected error for ${url}:`, error);
      return {
        url,
        error: `An unexpected error occurred during analysis: ${error.message || 'Unknown error'}.`,
      };
    }
  }
);
