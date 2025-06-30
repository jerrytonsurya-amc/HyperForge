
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
import {
  assessContentCharacteristics,
  type AssessContentCharacteristicsOutput,
  type AssessContentCharacteristicsInput,
} from './assess-content-characteristics-flow';
import {
  estimateRankingPotential,
  type EstimateRankingPotentialOutput,
  type EstimateRankingPotentialInput,
} from './estimate-ranking-potential-flow';

const AnalyzeCompetitorUrlInputSchema = z.object({
  url: z.string().url('Please provide a valid URL.'),
});
export type AnalyzeCompetitorUrlInput = z.infer<typeof AnalyzeCompetitorUrlInputSchema>;

const AnalyzeCompetitorUrlOutputSchema = z.object({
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


// Helper function to extract metadata and clean text from an HTML string
const extractPageData = (html: string) => {
  // Extract title
  let title = html.match(/<title>(.*?)<\/title>/i)?.[1] || 'No Title Found';

  // If title is generic or too long, try to find the first H1
  if (title === 'No Title Found' || title.length > 100) {
      const h1Match = html.match(/<h1[^>]*>(.*?)<\/h1>/i);
      if (h1Match?.[1]) {
          title = h1Match[1].replace(/<[^>]+>/g, '').trim();
      }
  }

  // Extract meta description
  let metaDescription = html.match(/<meta\s+name=["']description["']\s+content=["'](.*?)["']/i)?.[1] || 'No Meta Description Found';

  // Basic HTML-to-text conversion for word count and fallback description
  const bodyText = html
      .replace(/<head[^>]*>[\s\S]*?<\/head>/i, " ") // remove head
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, ' ') // strip all other tags
      .replace(/\s+/g, ' ') // collapse whitespace
      .trim();

  // If meta description is missing, use the first ~160 chars of body text
  if (metaDescription === 'No Meta Description Found' && bodyText.length > 0) {
      metaDescription = bodyText.substring(0, 160) + '...';
  }

  const wordCount = bodyText.split(/\s+/).filter(Boolean).length;

  return {
    title,
    metaDescription,
    wordCount: wordCount > 0 ? wordCount : 500, // Sensible default
  };
};

export async function analyzeCompetitorUrl(
  input: AnalyzeCompetitorUrlInput
): Promise<AnalyzeCompetitorUrlOutput> {
  return analyzeCompetitorUrlFlow(input);
}

const analyzeCompetitorUrlFlow = ai.defineFlow(
  {
    name: 'analyzeCompetitorUrlFlow',
    inputSchema: AnalyzeCompetitorUrlInputSchema,
    outputSchema: AnalyzeCompetitorUrlOutputSchema,
  },
  async ({ url }): Promise<AnalyzeCompetitorUrlOutput> => {
    try {
      // 1. Scrape the URL
      const scrapeResult = await fetchUrlContent({ url });

      if (scrapeResult.error || !scrapeResult.htmlContent) {
        console.error(`[analyzeCompetitorUrlFlow] Scraping failed for ${url}: ${scrapeResult.error}`);
        return { url, error: `Failed to scrape the URL: ${scrapeResult.error || 'No content found.'}` };
      }
      const htmlContent = scrapeResult.htmlContent;

      // 2. Extract metadata for analysis
      const { title, metaDescription, wordCount } = extractPageData(htmlContent);
      const scrapedData = { title, metaDescription, wordCount };

      // 3. Prepare inputs for parallel analysis
      const aiAnalysisInput: AssessContentCharacteristicsInput = {
        htmlContent: htmlContent,
        blogTitle: title,
      };

      const seoAnalysisInput: EstimateRankingPotentialInput = {
        blogHtml: htmlContent,
        primaryKeyword: title, // Using title as a proxy for primary keyword
        metaTitle: title,
        metaDescription: metaDescription,
        targetWordCount: wordCount,
      };

      // 4. Run analyses in parallel
      const [aiResult, seoResult] = await Promise.allSettled([
        assessContentCharacteristics(aiAnalysisInput),
        estimateRankingPotential(seoAnalysisInput),
      ]);

      const aiAnalysis = aiResult.status === 'fulfilled' ? aiResult.value : undefined;
      const seoAnalysis = seoResult.status === 'fulfilled' ? seoResult.value : undefined;

      if (aiResult.status === 'rejected') {
          console.error(`[analyzeCompetitorUrlFlow] AI analysis failed for ${url}:`, aiResult.reason);
      }
      if (seoResult.status === 'rejected') {
          console.error(`[analyzeCompetitorUrlFlow] SEO analysis failed for ${url}:`, seoResult.reason);
      }

      return {
        url,
        aiAnalysis,
        seoAnalysis,
        scrapedData,
        error: !aiAnalysis && !seoAnalysis ? 'Both AI and SEO analysis failed.' : undefined,
      };
    } catch (error: any) {
      console.error(`[analyzeCompetitorUrlFlow] Unexpected error for ${url}:`, error);
      return {
        url,
        error: `An unexpected error occurred during analysis: ${error.message || 'Unknown error'}.`,
      };
    }
  }
);
