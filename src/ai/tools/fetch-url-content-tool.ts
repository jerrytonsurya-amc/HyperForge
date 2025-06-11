
'use server';
/**
 * @fileOverview A Genkit tool for fetching and extracting HTML content from a URL.
 *
 * - fetchUrlContentTool - The main tool function.
 * - FetchUrlContentInput - The input type for the tool.
 * - FetchUrlContentOutput - The output type for the tool.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const FetchUrlContentInputSchema = z.object({
  url: z.string().url().describe('The URL to fetch content from.'),
});
export type FetchUrlContentInput = z.infer<typeof FetchUrlContentInputSchema>;

export const FetchUrlContentOutputSchema = z.object({
  url: z.string().url().describe('The URL from which content was fetched.'),
  htmlContent: z.string().optional().describe('The fetched HTML content of the page. Empty if fetching failed or if content type was not HTML.'),
  error: z.string().optional().describe('An error message if fetching failed.'),
});
export type FetchUrlContentOutput = z.infer<typeof FetchUrlContentOutputSchema>;

export const fetchUrlContentTool = ai.defineTool(
  {
    name: 'fetchUrlContentTool',
    description: 'Fetches HTML content from a given URL. Returns the HTML or an error message.',
    inputSchema: FetchUrlContentInputSchema,
    outputSchema: FetchUrlContentOutputSchema,
  },
  async (input: FetchUrlContentInput): Promise<FetchUrlContentOutput> => {
    try {
      const response = await fetch(input.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', // Act like a common crawler
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        },
        // It's generally better not to follow redirects automatically for a tool like this,
        // or at least be aware of it, as it can lead to unexpected content or loops.
        // redirect: 'manual', // or 'error' 
      });

      if (!response.ok) {
        return {
          url: input.url,
          error: `Failed to fetch URL: ${response.status} ${response.statusText}`,
        };
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('text/html')) {
        return {
          url: input.url,
          error: `Content type is not HTML: ${contentType}`,
        };
      }

      const html = await response.text();
      // Basic cleaning could be done here if needed, but the flow itself limits the length.
      // For example, removing script/style tags.
      // let textContent = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
      // textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
      // textContent = textContent.replace(/<[^>]*>/g, ' ').trim(); // This would give text, not HTML. The flow expects HTML.
      
      return {
        url: input.url,
        htmlContent: html, // Return the raw HTML
      };
    } catch (e: any) {
      console.error(`Error in fetchUrlContentTool for ${input.url}:`, e);
      return {
        url: input.url,
        error: `An unexpected error occurred while fetching the URL: ${e.message}`,
      };
    }
  }
);

    