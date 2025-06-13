
'use server';
/**
 * @fileOverview Generates a blog post based on provided inputs.
 *
 * - generateBlogPost - A function that generates a blog post.
 * - GenerateBlogPostInput - The input type for the generateBlogPost function.
 * - GenerateBlogPostOutput - The return type for the generateBlogPost function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'genkit';
import { fetchUrlContentTool, type FetchUrlContentOutput } from '@/ai/tools/fetch-url-content-tool';

const GenerateBlogPostInputSchema = z.object({
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for SEO.'),
  secondaryKeyword: z.string().describe('The secondary keyword for SEO.'),
  tone: z
    .enum([
      'Informative',
      'Casual',
      'Formal',
      'Humorous',
      'Persuasive',
      'Technical',
      'Storytelling',
      'Academic',
      'Empathetic',
    ])
    .describe('The tone of the blog post.'),
  targetWordCount: z.number().describe('The target word count for the blog post.'),
  referenceUrl1: z.string().url().optional().or(z.literal('')).describe('Optional URL for the first reference blog post for structural inspiration.'),
  referenceUrl2: z.string().url().optional().or(z.literal('')).describe('Optional URL for the second reference blog post for structural inspiration.'),
  referenceUrl3: z.string().url().optional().or(z.literal('')).describe('Optional URL for the third reference blog post for structural inspiration.'),
  knowledgeBaseFileContent: z.string().optional().describe('Content from the uploaded knowledge base .txt file, providing SEO instructions or content guidelines.'),
  brandGuidelinesFileContent: z.string().optional().describe('Content from the uploaded brand guidelines .txt file, providing compliance rules, do\'s & don\'ts, or brand voice information.'),
});

export type GenerateBlogPostInput = z.infer<typeof GenerateBlogPostInputSchema>;

const InternalGenerateBlogPostPromptInputSchema = GenerateBlogPostInputSchema.extend({
  scrapedReferenceStructures: z.string().optional().describe('Combined text content scraped from reference URLs for structural inspiration.')
});
type InternalGenerateBlogPostPromptInput = z.infer<typeof InternalGenerateBlogPostPromptInputSchema>;


const GenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('SEO-friendly meta title (50-60 chars).'),
  metaDescription: z.string().describe('Compelling meta description (150-160 chars).'),
  blogPostContent: z.string().describe('Blog post content in HTML format.'),
  referenceFetchResults: z.array(z.object({
    url: z.string().url(),
    htmlContent: z.string().optional(),
    error: z.string().optional()
  })).optional().describe('Results of fetching reference URLs, including any errors.'),
});

export type GenerateBlogPostOutput = z.infer<typeof GenerateBlogPostOutputSchema>;


export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  const referenceFetchResults: Array<{url: string, htmlContent?: string, error?: string}> = [];
  let accumulatedScrapedHtml: string = "";

  const urlsToFetch = [input.referenceUrl1, input.referenceUrl2, input.referenceUrl3].filter(Boolean).filter(url => url && url.trim() !== '') as string[];


  if (urlsToFetch.length > 0) {
    const fetchPromises = urlsToFetch.map(async (url) => {
        try {
            return await fetchUrlContentTool({ url });
        } catch (e: any) {
            console.error(`[generateBlogPost] Fetch tool execution failed for ${url}:`, e);
            return { url, error: `Tool execution failed: ${e.message}` };
        }
    });
    const results = await Promise.all(fetchPromises);
    
    results.forEach(result => {
      referenceFetchResults.push(result);
      if (result.htmlContent && !result.error) {
        let textContent = result.htmlContent;
        // Basic text extraction - consider a more robust HTML-to-text library if complex structures are common
        textContent = textContent.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
        textContent = textContent.replace(/<[^>]*>/g, ' ');
        textContent = textContent.replace(/\s\s+/g, ' ').trim();
        if (textContent.length > 10000) { // Truncate very long content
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
  
  const promptInput: InternalGenerateBlogPostPromptInput = {
    ...input,
    referenceUrl1: input.referenceUrl1 || undefined, // Ensure empty strings become undefined
    referenceUrl2: input.referenceUrl2 || undefined,
    referenceUrl3: input.referenceUrl3 || undefined,
    scrapedReferenceStructures: finalScrapedContentsForPrompt,
  };

  const flowResult = await generateBlogPostFlow(promptInput);
  return { ...flowResult, referenceFetchResults: referenceFetchResults.length > 0 ? referenceFetchResults : undefined };
}


const generateBlogPostPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: InternalGenerateBlogPostPromptInputSchema},
  output: {schema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true })},
  // No explicit model here, will use default from genkit.ts
  config: { 
    temperature: 0.7,
  },
  prompt: `You are an expert blog writer. Your task is to generate a blog post based on the provided inputs.

  Blog Title: {{{blogTitle}}}
  Primary Keyword: {{{primaryKeyword}}}
  Secondary Keyword: {{{secondaryKeyword}}}
  Tone: {{{tone}}}
  Target Word Count: {{{targetWordCount}}}

  {{#if referenceUrl1}}
  Reference Blog URL 1 (for context, may have been skipped if fetching failed): {{{referenceUrl1}}}
  {{/if}}
  {{#if referenceUrl2}}
  Reference Blog URL 2 (for context, may have been skipped if fetching failed): {{{referenceUrl2}}}
  {{/if}}
  {{#if referenceUrl3}}
  Reference Blog URL 3 (for context, may have been skipped if fetching failed): {{{referenceUrl3}}}
  {{/if}}

  {{#if scrapedReferenceStructures}}
  Scraped Text Content from Reference URLs (use this to understand their structure, headings, and content flow for inspiration. Do NOT copy directly, but emulate the organizational style if appropriate for the new topic):
  {{{scrapedReferenceStructures}}}
  {{else}}
  {{#if referenceUrl1}} {{!-- Check if any reference URLs were provided at all --}}
  (No content could be scraped from the provided reference URLs, or they were not parseable. Proceeding without structural reference from them.)
  {{/if}}
  {{/if}}

  {{#if knowledgeBaseFileContent}}
  User-Provided Knowledge Base (Specific SEO instructions/content guidelines to prioritize):
  {{{knowledgeBaseFileContent}}}
  {{/if}}

  {{#if brandGuidelinesFileContent}}
  User-Provided Brand Guidelines (Specific compliance rules/brand voice to prioritize):
  {{{brandGuidelinesFileContent}}}
  {{/if}}

  Instructions for HTML Output:
  - The blog post content MUST be in HTML format.
  - The main blog title (H1) MUST be identical to the "Blog Title" input: <h1>{{{blogTitle}}}</h1>.
  - Use H2, H3, and H4 tags for section and sub-section headings. All standard paragraphs of text MUST be enclosed within their own individual \`<p>...\</p>\` HTML tags.
  - Use <ul> or <ol> for lists, with <li> tags for each list item.
  - Generate an SEO-friendly meta title (50-60 characters).
  - Generate a compelling meta description (150-160 characters).
  - Integrate keywords naturally.
  - Ensure content is high-quality and relevant to the title and keywords.
  - Adhere to the specified tone and target word count.
  `,
});

const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: InternalGenerateBlogPostPromptInputSchema,
    outputSchema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true }),
     // No explicit model here, will use default from genkit.ts
  },
  async (promptInput: InternalGenerateBlogPostPromptInput) => {
    try {
      const response = await generateBlogPostPrompt(promptInput); // This call uses the prompt object, which inherits the model
      if (!response || !response.output) {
        console.error('generateBlogPostFlow: LLM did not return a valid output structure for blog post.');
        throw new Error('AI model did not return the expected output for blog post generation.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in generateBlogPostFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) {
          detailMessage += ` | Cause: ${String((error as any).cause)}`;
        }
        if ((error as any).details) {
             detailMessage += ` | Details: ${String((error as any).details)}`;
        } else if (error.cause && typeof error.cause === 'object' && error.cause !== null && 'message' in error.cause) {
             detailMessage += ` | Cause Message: ${String((error.cause as any).message)}`;
        }
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      throw new Error(`[generateBlogPostFlow] Failed to generate blog post. Detail: ${detailMessage}`);
    }
  }
);
