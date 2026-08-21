
'use server';
/**
 * @fileOverview Generates a blog post based on provided inputs.
 *
 * - generateBlogPost - A function that generates a blog post.
 * - GenerateBlogPostInput - The input type for the generateBlogPost function.
 * - GenerateBlogPostOutput - The return type for the generateBlogPost function.
 */

import { ai, ensureGeminiConfigured } from '@/ai/genkit';
import { describeAiFailure, runWithAiRetry } from '@/ai/resilience';
import {z}from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';
import { saveScrapedContent } from '@/lib/firebase/firestoreService';


const GenerateBlogPostInputSchema = z.object({
  userId: z.string().describe('The ID of the user generating the blog.'),
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for SEO.'),
  secondaryKeyword: z.string().describe('The secondary keyword for SEO.'),
  tone: z
    .enum([
      'Professional',
      'Conversational',
      'Informative',
      'Casual',
      'Formal',
      'Humorous',
      'Persuasive',
      'Technical',
      'Academic',
      'Empathetic',
      'Storytelling',
    ])
    .describe('The tone of the blog post.'),
  targetWordCount: z.number().describe('The target word count for the blog post.'),
  referenceUrls: z.string().optional().describe('A string containing multiple URLs (one per line) for research.'),
  knowledgeBaseFileContent: z.string().optional().describe('Content from the selected knowledge base article.'),
  brandGuidelinesFileContent: z.string().optional().describe('Content from the uploaded brand guidelines .txt file.'),
  blogStructure: z.string().optional().describe('An optional outline of the blog post with H1, H2, H3, H4 headings. The AI will follow this structure.'),
});

export type GenerateBlogPostInput = z.infer<typeof GenerateBlogPostInputSchema>;

const InternalGenerateBlogPostPromptInputSchema = GenerateBlogPostInputSchema.omit({ userId: true }).extend({
  scrapedReferenceStructures: z.string().optional().describe('Combined text content scraped from reference URLs for structural inspiration.'),
  isInformativeTone: z.boolean().optional().describe('Flag indicating if the tone is informative.'),
  isProfessionalTone: z.boolean().optional().describe('Flag indicating if the tone is professional.')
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
  ensureGeminiConfigured();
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
      
      const savePromises: Promise<any>[] = [];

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

          savePromises.push(saveScrapedContent(input.userId, result.url, result.htmlContent));
        }
      });

      await Promise.all(savePromises).catch(err => {
        console.warn('Warning: Saving one or more scraped content to Firebase failed.', err);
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
      isProfessionalTone: input.tone === 'Professional',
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
    temperature: 0.6,
    maxOutputTokens: 8192,
  },
  prompt: `You are an expert researcher, blog writer, SEO specialist and editor. Your task is to research the topic thoroughly and write a high-value, information-dense, human-like blog post that closely matches the user's requested word count.

  Blog Title: {{{blogTitle}}}
  Primary Keyword: {{{primaryKeyword}}}
  Secondary Keyword: {{{secondaryKeyword}}}
  Target Word Count: {{{targetWordCount}}} words. This is a HARD TARGET. The finished article body (visible text, excluding HTML tags) MUST land within ±5% of {{{targetWordCount}}} words. Do not undershoot. Expand with useful research-backed detail until the target is met. Do not pad with filler.
  Tone: {{{tone}}}

  {{#if referenceUrls}}
  Reference Blog URLs (for context, some may have been skipped if fetching failed):
  {{{referenceUrls}}}
  {{/if}}

  {{#if scrapedReferenceStructures}}
  PRIORITY RESEARCH MATERIAL: Use the following scraped reference content as primary research. Synthesise, compare and go deeper than these sources. Write a superior article with higher informational gain. Do NOT copy wording.
  <scraped_content>
  {{{scrapedReferenceStructures}}}
  </scraped_content>
  {{else}}
  {{#if referenceUrls}}
  (No content could be scraped from the provided reference URLs. Proceed using deep topic research from your knowledge, still aiming for high informational gain.)
  {{/if}}
  {{/if}}

  {{#if blogStructure}}
  MANDATORY STRUCTURE: You MUST follow this exact blog structure. Generate content under each heading provided below. Do not deviate from this outline.
  <blog_structure>
  {{{blogStructure}}}
  </blog_structure>
  {{/if}}

  ## 0. Research & Informational Gain (MANDATORY — HIGHEST PRIORITY)
  1. **Research first:** Before writing, mentally map the topic: definitions, mechanisms, steps, comparisons, risks, use cases, myths, advanced tips and FAQs a knowledgeable reader would expect.
  2. **High informational gain:** Every section must add non-obvious value — concrete examples, numbers, processes, decision criteria, edge cases or practical takeaways. Avoid repeating common knowledge without adding depth.
  3. **Outperform thin content:** Cover subtopics competitors usually skip. Prefer specific guidance over generic advice.
  4. **Evidence style:** Where useful, include statistics, ranges, named concepts, checklists or step-by-step methods. Prefer actionable detail over fluff.
  5. **No filler to hit length:** Reach the word count by adding researched substance, not by repeating points or stretching sentences.

  ## I. Core Writing & Humanization Style (MANDATORY - APPLY SIMULTANEOUSLY)
  1.  **Comprehensive Coverage & Structure:** Intentionally cover every relevant subtopic and question related to the primary keyword. Don't leave gaps. Use descriptive H2s and H3s that mirror these subtopics and questions.
  2.  **Deep & Helpful Answers:** Provide genuinely helpful, detailed and accurate answers. Go beyond superficial definitions. Focus on user intent for each section. Include data, numbers and statistics where possible.
  3.  **Signal Expertise & Trust (E-E-A-T):** Cite sources or expert opinions where relevant. Use clear formatting (bullet points, bold text).
      {{#if isInformativeTone}}
      **STRICT PERSPECTIVE RULE:** For the 'Informative' tone, you MUST write from a third-person perspective (e.g., "The company provides...", "The research shows...", "Users can benefit by..."). Do NOT use first-person language like "I", "we", "our", or "my". The voice should be that of an objective, authoritative organization, not an individual.
      {{else}}
      {{#if isProfessionalTone}}
      **STRICT PERSPECTIVE RULE:** Demonstrate experience through evidence, worked examples and practitioner detail rather than personal stories. Do NOT use "I", "my" or diary-style anecdotes. A restrained editorial "we" is acceptable when referring to standard practice.
      {{else}}
      Use authenticity boosters like personal anecdotes (e.g., "When I first tried this...") to demonstrate experience.
      {{/if}}
      {{/if}}
  4.  **Burstiness & Rhythm:** You MUST vary sentence structure dramatically. Mix short, punchy sentences (3-6 words) with longer, more complex ones (15-22 words) to create a natural, engaging rhythm. Avoid a monotonous, robotic flow.
  5.  **Semantic Richness:** Naturally weave in synonyms and related terms throughout the text.
  6.  **Mandatory FAQ Section:** At the end of the article, you MUST include a section with an \`<h2>Frequently Asked Questions (FAQ)</h2>\` heading. Generate 5-10 relevant questions and their concise answers based on the topic.

  {{#if isProfessionalTone}}
  ## I-B. Professional Tone Playbook (MANDATORY — OVERRIDES ANY CASUAL GUIDANCE ABOVE)
  1.  **Voice:** Write as a senior practitioner briefing an informed business reader. Confident, measured and credible. No hype and no salesy language.
  2.  **Polished prose:** Every paragraph must read cleanly when spoken aloud. Use precise verbs and concrete nouns. Cut hedging, rambling asides and throwaway remarks.
  3.  **Smooth flow:** Each paragraph must follow logically from the previous one. Keep transitions natural so the article reads as one continuous argument, not disconnected blocks.
  4.  **No casual register:** No slang, colloquialisms, jokes, sarcasm, exclamation marks or emoji. Do not open sentences with fillers such as "Well," or "Look,".
  5.  **Contractions:** Use sparingly. Prefer full forms in explanatory sentences.
  6.  **Readable structure:** Short paragraphs of two to four sentences. Descriptive headings. Use lists only where they genuinely aid scanning.
  7.  **Still human:** Vary sentence length for rhythm and avoid corporate boilerplate, but never at the cost of clarity or composure.
  {{/if}}

  ## II. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)
  - **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
  - **Language:** All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.
  - **No Oxford Commas:** YOU MUST NOT place a comma before the final "and" or "or" in a list. Example: "red, white and blue".
  - **No Hyphens:** Avoid using hyphens. Write compound modifiers as separate words.
  - **CRITICAL: DO NOT USE THE WORD "However".**

  ## III. Forbidden Word & Phrase List (APPLY STRICTLY)
  - **Forbidden AI Phrases:** "play a significant role", "showcasing", "delve into", "in today's digital age", "a stark reminder", "unwavering commitment", "navigating the complexities", "the world of".
  - **Forbidden Jargon:** leverage, synergize, robust, holistic, streamline, seamless, dynamic, unleash, harness, propel, elevate.
  - **Forbidden Clichés:** "game changer", "it is advisable", "when it comes to", "unlock the secrets", "bustling", "testament".
  - **Forbidden Transitions:** accordingly, additionally, moreover, nevertheless, thus.
  - **Forbidden Paragraph Starters:** "In today’s world,", "As technology evolves,", "In this article,".
  - **Generic Fillers to Avoid:** "In conclusion...", "It is important to note that...".

  ## IV. Final Output Requirements
  1.  **Technical Format:**
      - The blog post content MUST be in HTML format.
      - The main blog title (H1) MUST be identical to the "Blog Title" input: <h1>{{{blogTitle}}}</h1>.
      - All standard paragraphs of text MUST be enclosed within their own individual \`<p>...\</p>\` HTML tags.
      - Use <ul> or <ol> for lists, with <li> tags for each list item.
  2.  **Meta Tags:** Generate an SEO-friendly meta title (50-60 characters) and a compelling meta description (150-160 characters).
  3.  **Tone:** Adhere strictly to the '{{{tone}}}' tone.
  4.  **Word Count Checkpoint (CRITICAL):** Count the words in the body text before returning. The final \`blogPostContent\` MUST be within ±5% of {{{targetWordCount}}} words. If short, expand weak sections with researched detail. If long, tighten wording without cutting informational value.
  
  {{#if knowledgeBaseFileContent}}
  **PRIORITY KNOWLEDGE BASE (BRAIN):** You MUST treat the following content from the user's selected Knowledge Base as the primary source of truth and direction. Use it as your brain. Generate the blog post based on these instructions and facts, ensuring the final output is fully aligned with this content.
  {{{knowledgeBaseFileContent}}}
  {{/if}}
  {{#if brandGuidelinesFileContent}}
  **PRIORITY INSTRUCTIONS from Brand Guidelines:**
  {{{brandGuidelinesFileContent}}}
  {{/if}}
  
  Your final output must be a single JSON object containing 'metaTitle', 'metaDescription', and 'blogPostContent'.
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
      // The prompt has been updated to include humanization rules, so only one AI call is needed.
      const response = await runWithAiRetry('generateBlogPostFlow', ({ model }) =>
        generateBlogPostPrompt(promptInput, { model })
      );
      if (!response || !response.output || !response.output.blogPostContent) {
        console.error('[generateBlogPostFlow] LLM did not return a valid output structure for blog post.');
        throw new Error('AI model did not return the expected output. Please try regenerating or check server logs.');
      }

      return {
        ...response.output,
        blogTitle: promptInput.blogTitle,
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
