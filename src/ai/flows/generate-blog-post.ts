
'use server';
/**
 * @fileOverview Generates a blog post based on provided inputs.
 *
 * - generateBlogPost - A function that generates a blog post.
 * - GenerateBlogPostInput - The input type for the generateBlogPost function.
 * - GenerateBlogPostOutput - The return type for the generateBlogPost function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';

const GenerateBlogPostInputSchema = z.object({
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for SEO.'),
  secondaryKeyword: z.string().describe('The secondary keyword for SEO.'),
  tone: z
    .enum([
      'Conversational',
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
  referenceUrls: z.string().optional().describe('A string containing multiple URLs (one per line) for research.'),
  knowledgeBaseFileContent: z.string().optional().describe('Content from the uploaded knowledge base .txt file, providing SEO instructions or content guidelines.'),
  brandGuidelinesFileContent: z.string().optional().describe('Content from the uploaded brand guidelines .txt file, providing compliance rules, do\'s & don\'ts, or brand voice information.'),
  blogStructure: z.string().optional().describe('An optional outline of the blog post with H1, H2, H3, H4 headings. The AI will follow this structure.'),
});

export type GenerateBlogPostInput = z.infer<typeof GenerateBlogPostInputSchema>;

const InternalGenerateBlogPostPromptInputSchema = GenerateBlogPostInputSchema.extend({
  scrapedReferenceStructures: z.string().optional().describe('Combined text content scraped from reference URLs for structural inspiration.'),
  isInformativeTone: z.boolean().optional().describe('Flag indicating if the tone is informative.')
});
type InternalGenerateBlogPostPromptInput = z.infer<typeof InternalGenerateBlogPostPromptInputSchema>;


const GenerateBlogPostOutputSchema = z.object({
  blogTitle: z.string().describe('An engaging and SEO-friendly title for the blog post.'),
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
  try {
    const referenceFetchResults: Array<{url: string, htmlContent?: string, error?: string}> = [];
    let accumulatedScrapedHtml: string = "";

    let urlsToFetch: string[] = [];
    if (input.referenceUrls) {
        const allUrls = input.referenceUrls.split('\n').map(url => url.trim()).filter(Boolean);
        urlsToFetch = allUrls.filter(url => {
            try {
                new URL(url);
                return true;
            } catch (e) {
                console.warn(`[generateBlogPost] Invalid URL skipped: ${url}`);
                return false;
            }
        }).slice(0, 3); // Limit to top 3
    }

    if (urlsToFetch.length > 0) {
      const fetchPromises = urlsToFetch.map(async (url) => {
          try {
              const scrapeResult = await fetchUrlContent({ url });
              return { url, ...scrapeResult };
          } catch (e: any) {
              console.error(`[generateBlogPost] Fetch execution failed for ${url}:`, e);
              return { url, error: `Tool execution failed: ${e.message || String(e)}` };
          }
      });
      const results = await Promise.all(fetchPromises);
      
      results.forEach(result => {
        referenceFetchResults.push(result);
        if (result.htmlContent && !result.error) {
          let textContent = result.htmlContent;
          // Basic text extraction
          textContent = textContent.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
          textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
          textContent = textContent.replace(/<[^>]*>/g, ' ');
          textContent = textContent.replace(/\s\s+/g, ' ').trim();
          if (textContent.length > 4000) { 
              textContent = textContent.substring(0, 4000) + "... (content truncated)";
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
      referenceUrls: input.referenceUrls,
      scrapedReferenceStructures: finalScrapedContentsForPrompt,
      isInformativeTone: input.tone === 'Informative',
    };

    const flowResult = await generateBlogPostFlow(promptInput);
    return { ...flowResult, referenceFetchResults: referenceFetchResults.length > 0 ? referenceFetchResults : undefined };
  } catch (error: any) {
      console.error('[generateBlogPost] Top-level error during blog post generation:', error);
      // Forward the detailed error message from the flow
      throw new Error(`Failed to generate blog post: ${error.message || 'An unexpected server error occurred.'}`);
  }
}


const generateBlogPostPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: InternalGenerateBlogPostPromptInputSchema},
  output: {schema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true, blogTitle: true })},
  config: { 
    temperature: 0.7,
  },
  prompt: `You are an expert blog writer and SEO specialist. Your task is to generate a comprehensive, high-quality blog post based on the provided inputs, strictly applying advanced humanization techniques and avoiding AI-like phrases.

  Blog Title: {{{blogTitle}}}
  Primary Keyword: {{{primaryKeyword}}}
  Secondary Keyword: {{{secondaryKeyword}}}
  Target Word Count: Approximately {{{targetWordCount}}} words.
  Tone: {{{tone}}}

  {{#if referenceUrls}}
  Reference Blog URLs (for context, some may have been skipped if fetching failed):
  {{{referenceUrls}}}
  {{/if}}

  {{#if scrapedReferenceStructures}}
  PRIORITY KNOWLEDGE BASE: You MUST use the following scraped text content from reference URLs as a primary knowledge base for in-depth research. Your goal is to write a superior, more comprehensive article covering the same topics. Do NOT copy directly, but use this as your main source of information and for understanding structure, headings, and content flow.
  <scraped_content>
  {{{scrapedReferenceStructures}}}
  </scraped_content>
  {{else}}
  {{#if referenceUrls}}
  (No content could be scraped from the provided reference URLs, or they were not parseable. Proceed by generating content based on the keywords and your general knowledge.)
  {{/if}}
  {{/if}}

  {{#if blogStructure}}
  MANDATORY STRUCTURE: You MUST follow this exact blog structure. Generate content under each heading provided below. Do not deviate from this outline.
  <blog_structure>
  {{{blogStructure}}}
  </blog_structure>
  {{/if}}

  ## I. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)
  - **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (₹ or INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
  - **Language:** All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.
  - **No Oxford Commas:** YOU MUST NOT place a comma before the final "and" or "or" in a list. For example, write "red, white and blue". DO NOT write "red, white, and blue". This is a strict rule.
  - **No Hyphens:** Avoid using hyphens. Write compound modifiers as separate words (e.g., "state of the art" not "state-of-the-art").
  - **No Contractions:** Always use the full form of words. For example, write "you are" instead of "you're", "it is" instead of "it's", and "do not" instead of "don't".

  ## II. Human Writing Guidelines (APPLY STRICTLY)
  You must avoid the following words, phrases, and patterns to ensure the content is authentic and engaging.

  - **Forbidden AI Phrases & Clichés:** "play a significant role", "showcasing", "delve into", "in today's digital age", "a stark reminder", "unwavering commitment", "navigating the complexities", "the world of", "game changer", "it is advisable", "when it comes to", "unlock the secrets", "bustling", "testament".
  - **Forbidden Jargon:** leverage, synergize, robust, holistic, streamline, seamless, dynamic, unleash, harness, propel, elevate.
  - **Forbidden Transitions:** accordingly, additionally, moreover, nevertheless, thus. **CRITICAL: DO NOT USE THE WORD "However". Sentences starting with "Furthermore" MUST BE ELIMINATED entirely.**
  - **Forbidden Paragraph Starters:** "In today’s world,", "As technology evolves,", "In this article,".
  - **Generic Fillers to Avoid:** "In conclusion...", "It is important to note that...".


  ## III. Core Writing Style (MANDATORY)
  1.  **Maximize Perplexity and Burstiness:** You MUST write with maximum perplexity and burstiness to avoid sounding like AI.
      - **Perplexity:** Use a rich vocabulary and avoid predictable, common sentence structures. Your writing should be nuanced and not easily anticipated.
      - **Burstiness:** Vary sentence length dramatically. Combine short, punchy sentences with longer, more complex and descriptive ones to create a natural, engaging rhythm.
  2.  **Comprehensive Coverage & Structure:** Intentionally cover every single relevant subtopic and question related to the primary keyword. Don't leave gaps. Use descriptive H2s and H3s that directly mirror these subtopics and questions.
  3.  **Deep & Helpful Answers:** Provide genuinely helpful, detailed, and accurate answers to each question within its relevant section. Go beyond superficial definitions. Focus on user intent for each section.
  4.  **Signal Expertise & Trust (E-E-A-T):** Cite sources or expert opinions where relevant. Use clear formatting (bullet points, bold text).
      {{#if isInformativeTone}}
      **STRICT PERSPECTIVE RULE:** For the 'Informative' tone, you MUST write from a third-person perspective (e.g., "The company provides...", "The research shows...", "Users can benefit by..."). Do NOT use first-person language like "I", "we", "our", or "my". The voice should be that of an objective, authoritative organization, not an individual.
      {{else}}
      Use authenticity boosters like personal anecdotes (e.g., "When I first tried this...") to demonstrate experience.
      {{/if}}
  5.  **Semantic Richness:** Naturally weave in synonyms and related terms throughout the text.
  6.  **Technical Requirements:**
      - The blog post content MUST be in HTML format.
      - The main blog title (H1) MUST be identical to the "Blog Title" input: <h1>{{{blogTitle}}}</h1>.
      - All standard paragraphs of text MUST be enclosed within their own individual \`<p>...\</p>\` HTML tags.
      - Use <ul> or <ol> for lists, with <li> tags for each list item.
  7.  **Meta Tags:** Generate an SEO-friendly meta title (50-60 characters) and a compelling meta description (150-160 characters).
  8.  **Tone & Word Count:** Adhere strictly to the '{{{tone}}}' tone and aim for approximately {{{targetWordCount}}} words.

  {{#if knowledgeBaseFileContent}}
  **PRIORITY INSTRUCTIONS from User-Provided Knowledge Base:**
  {{{knowledgeBaseFileContent}}}
  {{/if}}
  {{#if brandGuidelinesFileContent}}
  **PRIORITY INSTRUCTIONS from User-Provided Brand Guidelines:**
  {{{brandGuidelinesFileContent}}}
  {{/if}}
  `,
});

const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: InternalGenerateBlogPostPromptInputSchema,
    outputSchema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true }),
  },
  async (promptInput: InternalGenerateBlogPostPromptInput): Promise<Omit<GenerateBlogPostOutput, 'referenceFetchResults'>> => {
    try {
      const response = await generateBlogPostPrompt(promptInput); 
      if (!response || !response.output) {
        console.error('[generateBlogPostFlow] LLM did not return a valid output structure for blog post.');
        throw new Error('AI model did not return the expected output. Please try regenerating or check server logs.');
      }
      return {
        ...response.output,
        blogTitle: promptInput.blogTitle, // Pass the title from the input
      };
    } catch (error: any) {
      console.error('[generateBlogPostFlow] Error during blog post generation:', error);
      // Log the detailed error server-side
      let detailMessage = 'An unexpected error occurred.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      console.error(`[generateBlogPostFlow] Full error detail: ${detailMessage}`);
      // Throw a new error that includes the detailed message, which will be caught by the calling function.
      throw new Error(detailMessage);
    }
  }
);
