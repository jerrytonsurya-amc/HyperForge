// use server'
'use server';
/**
 * @fileOverview Generates a blog post based on provided inputs.
 *
 * - generateBlogPost - A function that generates a blog post.
 * - GenerateBlogPostInput - The input type for the generateBlogPost function.
 * - GenerateBlogPostOutput - The return type for the generateBlogPost function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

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
  referenceBlogUrls: z
    .array(z.string().url("Each reference blog URL must be a valid URL."))
    .max(3)
    .optional()
    .describe('Up to 3 reference blog URLs for structural inspiration.'),
  knowledgeBase: z.string().optional().describe('Knowledge base for SEO instructions/content guidelines.'),
  brandGuidelines: z.string().optional().describe('Brand guidelines for compliance rules/brand voice.'),
});

export type GenerateBlogPostInput = z.infer<typeof GenerateBlogPostInputSchema>;

// Internal schema for the prompt, including scraped content
const InternalGenerateBlogPostPromptInputSchema = GenerateBlogPostInputSchema.extend({
  scrapedReferenceStructures: z.string().optional().describe('Combined text content scraped from reference URLs for structural inspiration.')
});
type InternalGenerateBlogPostPromptInput = z.infer<typeof InternalGenerateBlogPostPromptInputSchema>;


const GenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('SEO-friendly meta title (50-60 chars).'),
  metaDescription: z.string().describe('Compelling meta description (150-160 chars).'),
  blogPostContent: z.string().describe('Blog post content in HTML format.'),
});

export type GenerateBlogPostOutput = z.infer<typeof GenerateBlogPostOutputSchema>;

async function fetchAndExtractText(url: string): Promise<string> {
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }}); // Added User-Agent
    if (!response.ok) {
      console.error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
      return `Error fetching content from ${url}: ${response.status} ${response.statusText}. Please ensure the URL is publicly accessible.`;
    }
    const html = await response.text();
    // Basic text extraction: remove script/style tags, then strip all other HTML tags.
    // This is rudimentary; complex sites or SPAs might not yield useful "structure".
    let textContent = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
    textContent = textContent.replace(/<[^>]*>/g, ' '); // Strip remaining HTML tags
    textContent = textContent.replace(/\s\s+/g, ' ').trim(); // Normalize whitespace
    
    if (textContent.length > 10000) { // Limit length to avoid overly large prompt inputs
        textContent = textContent.substring(0, 10000) + "... (content truncated)";
    }
    return `Content from ${url}:\n${textContent}\n\n`;
  } catch (error: any) {
    console.error(`Error fetching or processing ${url}:`, error);
    return `Error processing ${url}: ${error.message}. Please ensure the URL is valid and publicly accessible.\n\n`;
  }
}

export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  let scrapedContents: string | undefined = undefined;

  if (input.referenceBlogUrls && input.referenceBlogUrls.length > 0) {
    const scrapedResults = await Promise.all(
      input.referenceBlogUrls.map(url => fetchAndExtractText(url))
    );
    scrapedContents = scrapedResults.join('');
  }
  
  const promptInput: InternalGenerateBlogPostPromptInput = {
    ...input,
    scrapedReferenceStructures: scrapedContents,
  };

  return generateBlogPostFlow(promptInput);
}

const generateBlogPostPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: InternalGenerateBlogPostPromptInputSchema},
  output: {schema: GenerateBlogPostOutputSchema},
  prompt: `You are an expert blog writer.

  Based on the following input, generate a blog post.

  Title: {{{blogTitle}}}
  Primary Keyword: {{{primaryKeyword}}}
  Secondary Keyword: {{{secondaryKeyword}}}
  Tone: {{{tone}}}
  Target Word Count: {{{targetWordCount}}}

  {{#if referenceBlogUrls.length}}
  Reference Blog URLs (for context):
  {{#each referenceBlogUrls}}
  - {{{this}}}
  {{/each}}
  {{/if}}

  {{#if scrapedReferenceStructures}}
  Scraped Text Content from Reference URLs (use this to understand their structure, headings, and content flow for inspiration. Do NOT copy directly, but emulate the organizational style if appropriate for the new topic):
  {{{scrapedReferenceStructures}}}
  {{/if}}

  {{#if knowledgeBase}}
  Knowledge Base (SEO instructions/content guidelines):
  {{{knowledgeBase}}}
  {{/if}}

  {{#if brandGuidelines}}
  Brand Guidelines (compliance rules/brand voice):
  {{{brandGuidelines}}}
  {{/if}}

  Instructions:
  - The blog post content should be in HTML format, including H1 for the title.
  - Use H2/H3/H4 for sections.
  - Include paragraphs and lists where appropriate.
  - If 'Scraped Text Content from Reference URLs' was provided, analyze its structure (e.g., how it uses headings, sections, lists, paragraph flow) and try to emulate a similar high-level organizational style in your generated blog post. Adapt this structure to the new blog title and keywords. Do not copy content directly from the references.
  - Include HTML comment placeholders for images/videos/internal links like <!-- IMAGE_PLACEHOLDER: Suggested image of a cat playing with yarn -->.
  - Generate an SEO-friendly meta title (50-60 characters).
  - Generate a compelling meta description (150-160 characters).
  `,
});

const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: InternalGenerateBlogPostPromptInputSchema, // Uses the internal schema
    outputSchema: GenerateBlogPostOutputSchema,
  },
  async (promptInput: InternalGenerateBlogPostPromptInput) => { // Type updated here
    const {output} = await generateBlogPostPrompt(promptInput);
    return output!;
  }
);
