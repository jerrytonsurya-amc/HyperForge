'use server';

/**
 * @fileOverview A server action to scrape a URL and save its content to Firestore.
 *
 * - scrapeAndSaveUrl - Scrapes content from a given URL and saves it.
 * - ScrapeAndSaveUrlInput - Input for the action.
 * - ScrapeAndSaveUrlOutput - Output of the action.
 */

import { z } from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';
import { saveScrapedContent } from '@/lib/firebase/firestoreService';

const ScrapeAndSaveUrlInputSchema = z.object({
  url: z.string().url('Please provide a valid URL.'),
  userId: z.string().min(1, 'User ID is required.'),
});
export type ScrapeAndSaveUrlInput = z.infer<typeof ScrapeAndSaveUrlInputSchema>;

export type ScrapeAndSaveUrlOutput = {
  success: boolean;
  documentId?: string;
  error?: string;
};

export async function scrapeAndSaveUrl(
  input: ScrapeAndSaveUrlInput
): Promise<ScrapeAndSaveUrlOutput> {
    try {
        const validatedInput = ScrapeAndSaveUrlInputSchema.parse(input);
        const { url, userId } = validatedInput;

        // 1. Scrape the content
        const scrapeResult = await fetchUrlContent({ url });
        if (scrapeResult.error || !scrapeResult.htmlContent) {
            throw new Error(scrapeResult.error || 'Failed to scrape the URL content.');
        }

        // 2. Save to database
        const documentId = await saveScrapedContent(
            userId,
            url,
            scrapeResult.htmlContent
        );

        return { success: true, documentId };

    } catch (error: any) {
        console.error('[scrapeAndSaveUrl] Error:', error);
        return {
            success: false,
            error: error.message || 'An unexpected error occurred while scraping and saving.',
        };
    }
}
