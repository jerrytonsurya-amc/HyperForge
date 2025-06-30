
'use server';
/**
 * @fileOverview A simple async function for fetching and extracting HTML content from a URL.
 */

interface FetchResult {
  htmlContent?: string;
  error?: string;
}

export async function fetchUrlContent(args: { url: string }): Promise<FetchResult> {
  try {
    const response = await fetch(args.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      },
    });

    if (!response.ok) {
      return {
        error: `Failed to fetch URL: ${response.status} ${response.statusText}`,
      };
    }

    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('text/html')) {
      return {
        error: `Content type is not HTML: ${contentType}`,
      };
    }

    const html = await response.text();
    return {
      htmlContent: html,
    };
  } catch (e: any) {
    console.error(`Error in fetchUrlContent for ${args.url}:`, e);
    return {
      error: `An unexpected error occurred while fetching the URL: ${e.message}`,
    };
  }
}
