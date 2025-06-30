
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

// Use z.any() to break the module-load-time dependency that was causing errors.
const AnalyzeCompetitorUrlOutputSchema = z.object({
  aiAnalysis: z.any().optional(),
  seoAnalysis: z.any().optional(),
  error: z.string().optional(),
  url: z.string().url(),
});

// Define the TypeScript type separately to maintain type safety in our code.
export type AnalyzeCompetitorUrlOutput = {
  aiAnalysis?: AssessContentCharacteristicsOutput;
  seoAnalysis?: EstimateRankingPotentialOutput;
  error?: string;
  url: string;
};


// Helper function to extract metadata from HTML string
const extractMetadata = (html: string) => {
    const titleMatch = html.match(/<title>(.*?)<\/title>/i);
    const metaDescMatch = html.match(/<meta\s+name=["']description["']\s+content=["'](.*?)["']/i);
    const bodyText = html.replace(/<style[^>]*>.*<\/style>/gs, ' ')
                           .replace(/<script[^>]*>.*<\/script>/gs, ' ')
                           .replace(/<[^>]+>/g, ' ')
                           .replace(/\s\s+/g, ' ')
                           .trim();

    const wordCount = bodyText.split(/\s+/).filter(Boolean).length;

    return {
        title: titleMatch ? titleMatch[1] : 'No Title Found',
        metaDescription: metaDescMatch ? metaDescMatch[1] : 'No Meta Description Found',
        wordCount: wordCount > 0 ? wordCount : 500, // provide a sensible default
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
      const { title, metaDescription, wordCount } = extractMetadata(htmlContent);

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
