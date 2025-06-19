
'use server';

/**
 * @fileOverview AI agent that regenerates a blog post based on given input parameters.
 *
 * - regenerateBlogPost - A function that handles the blog post regeneration process.
 * - RegenerateBlogPostInput - The input type for the regenerateBlogPost function.
 * - RegenerateBlogPostOutput - The return type for the regenerateBlogPost function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'genkit';
import { fetchUrlContentTool, type FetchUrlContentOutput } from '@/ai/tools/fetch-url-content-tool';

const FetchUrlContentOutputSchema = z.object({
  url: z.string().url().describe('The URL from which content was fetched.'),
  htmlContent: z.string().optional().describe('The fetched HTML content of the page. Empty if fetching failed or if content type was not HTML.'),
  error: z.string().optional().describe('An error message if fetching failed.'),
});

const RegenerateBlogPostInputSchema = z.object({
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for the blog post.'),
  secondaryKeyword: z.string().describe('The secondary keyword for the blog post.'),
  tone: z
    .enum(['Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic'])
    .describe('The tone of the blog post.'),
  targetWordCount: z
    .number()
    .describe('The target word count for the blog post.'),
  knowledgeBaseFileContent: z.string().optional().describe('Content from the uploaded knowledge base .txt file.'),
  brandGuidelinesFileContent: z.string().optional().describe('Content from the uploaded brand guidelines .txt file.'),
  referenceUrl1: z.string().url().optional().or(z.literal('')).describe('Optional URL for the first reference blog post.'),
  referenceUrl2: z.string().url().optional().or(z.literal('')).describe('Optional URL for the second reference blog post.'),
  referenceUrl3: z.string().url().optional().or(z.literal('')).describe('Optional URL for the third reference blog post.'),
});
export type RegenerateBlogPostInput = z.infer<typeof RegenerateBlogPostInputSchema>;

const RegenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('A concise and SEO-friendly meta title (50-60 chars).'),
  metaDescription: z.string().describe('A compelling meta description (150-160 chars).'),
  blogPost: z.string().describe('The regenerated blog post content in HTML format.'),
  referenceFetchResults: z.array(FetchUrlContentOutputSchema).optional().describe('Results of fetching reference URLs.'),
});
export type RegenerateBlogPostOutput = z.infer<typeof RegenerateBlogPostOutputSchema>;

const InternalRegeneratePromptInputSchema = RegenerateBlogPostInputSchema.extend({
  scrapedReferenceStructures: z.string().optional().describe('Combined text content from reference URLs.'),
  existingHtmlContent: z.string().optional().describe('The existing HTML content of the blog post to regenerate or refine (if available).')
});
type InternalRegeneratePromptInput = z.infer<typeof InternalRegeneratePromptInputSchema>;


export async function regenerateBlogPost(
  input: RegenerateBlogPostInput & { existingHtmlContent?: string }
): Promise<RegenerateBlogPostOutput> {
  const referenceFetchResults: FetchUrlContentOutput[] = [];
  let accumulatedScrapedHtml: string = "";

  const urlsToFetch = [input.referenceUrl1, input.referenceUrl2, input.referenceUrl3].filter(Boolean).filter(url => url && url.trim() !== '') as string[];

  if (urlsToFetch.length > 0) {
    const fetchPromises = urlsToFetch.map(async (url) => {
        try {
            return await fetchUrlContentTool({ url });
        } catch (e: any) {
            console.error(`[regenerateBlogPost] Fetch tool execution failed for ${url}:`, e);
            return { url, error: `Tool execution failed: ${e.message || String(e)}` };
        }
    });
    const results = await Promise.all(fetchPromises);
    
    results.forEach(result => {
      referenceFetchResults.push(result);
      if (result.htmlContent && !result.error) {
        let textContent = result.htmlContent;
        textContent = textContent.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
        textContent = textContent.replace(/<[^>]*>/g, ' ');
        textContent = textContent.replace(/\s\s+/g, ' ').trim();
        if (textContent.length > 10000) { 
            textContent = textContent.substring(0, 10000) + "... (content truncated)";
        }
        accumulatedScrapedHtml += `Content from ${result.url}:\n${textContent}\n\n`;
      }
    });
  }
  
  let finalScrapedContentsForPrompt: string | undefined = undefined;
  if (accumulatedScrapedHtml.trim() !== "") {
    finalScrapedContentsForPrompt = accumulatedScrapedHtml;
  }

  const promptInput: InternalRegeneratePromptInput = {
    ...input,
    referenceUrl1: input.referenceUrl1 || undefined,
    referenceUrl2: input.referenceUrl2 || undefined,
    referenceUrl3: input.referenceUrl3 || undefined,
    scrapedReferenceStructures: finalScrapedContentsForPrompt,
    existingHtmlContent: input.existingHtmlContent,
  };
  
  const flowResult = await regenerateBlogPostFlow(promptInput);
  return { ...flowResult, referenceFetchResults: referenceFetchResults.length > 0 ? referenceFetchResults : undefined };
}

const regeneratePrompt = ai.definePrompt({
  name: 'regenerateBlogPostPrompt',
  input: {schema: InternalRegeneratePromptInputSchema},
  output: {schema: RegenerateBlogPostOutputSchema.omit({ referenceFetchResults: true })},
  config: { temperature: 0.75 },
  prompt: `You are an expert blog writer. Regenerate or significantly refine the blog post based on the provided parameters and existing content (if any).

Blog Title: "{{{blogTitle}}}"
Primary Keyword: "{{{primaryKeyword}}}"
Secondary Keyword: "{{{secondaryKeyword}}}"
Target Word Count: Approximately {{{targetWordCount}}} words.

{{#if existingHtmlContent}}
Existing HTML Content to Regenerate/Refine:
<details>
  <summary>Click to view Existing HTML Content</summary>
  <pre>{{{existingHtmlContent}}}</pre>
</details>
Your task is to rewrite this existing content based on the other parameters. If the existing content is very short or just a placeholder, generate new content.
{{else}}
No existing content provided. Generate a new blog post based on the title and keywords.
{{/if}}

{{#if referenceUrl1}}
Reference Blog URL 1: {{{referenceUrl1}}}
{{/if}}
{{#if referenceUrl2}}
Reference Blog URL 2: {{{referenceUrl2}}}
{{/if}}
{{#if referenceUrl3}}
Reference Blog URL 3: {{{referenceUrl3}}}
{{/if}}

{{#if scrapedReferenceStructures}}
Scraped Text Content from Reference URLs (for structural inspiration - DO NOT COPY TEXT):
{{{scrapedReferenceStructures}}}
{{/if}}

Output Instructions:
- Regenerate or refine the content to be in a '{{{tone}}}' tone. This is a crucial instruction.
- The blog post content MUST be in HTML format.
- The main blog title (H1) MUST be: <h1>{{{blogTitle}}}</h1>.
- Use H2, H3, H4 for headings. Paragraphs in <p> tags. Lists in <ul> or <ol>.
- Generate an SEO-friendly meta title (50-60 characters).
- Generate a compelling meta description (150-160 characters).
- Ensure the content is high-quality, integrates keywords naturally, and aims for approximately {{{targetWordCount}}} words.
{{#if knowledgeBaseFileContent}}
Prioritize instructions from Knowledge Base:
{{{knowledgeBaseFileContent}}}
{{/if}}
{{#if brandGuidelinesFileContent}}
Prioritize instructions from Brand Guidelines:
{{{brandGuidelinesFileContent}}}
{{/if}}
`,
});


const regenerateBlogPostFlow = ai.defineFlow(
  {
    name: 'regenerateBlogPostFlow',
    inputSchema: InternalRegeneratePromptInputSchema,
    outputSchema: RegenerateBlogPostOutputSchema.omit({ referenceFetchResults: true }),
  },
  async (promptInput: InternalRegeneratePromptInput) => {
    try {
      const response = await regeneratePrompt(promptInput);
      if (!response || !response.output) {
        console.error('[regenerateBlogPostFlow] LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output. Please try regenerating or check server logs.');
      }
      return response.output;
    } catch (error: any) {
      console.error('[regenerateBlogPostFlow] Error during blog post regeneration:', error);
      // Log the detailed error server-side
      let detailMessage = 'An unexpected error occurred.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      console.error(`[regenerateBlogPostFlow] Full error detail: ${detailMessage}`);
      // Throw a simpler, client-safe error
      throw new Error('Failed to regenerate blog post due to a server-side issue. Check server logs for details or try again.');
    }
  }
);

