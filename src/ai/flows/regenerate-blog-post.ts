
'use server';

/**
 * @fileOverview AI agent that regenerates a blog post based on given input parameters.
 *
 * - regenerateBlogPost - A function that handles the blog post regeneration process.
 * - RegenerateBlogPostInput - The input type for the regenerateBlogPost function.
 * - RegenerateBlogPostOutput - The return type for the regenerateBlogPost function.
 */

import {ai}from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import {z}from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';
import { saveScrapedContent } from '@/lib/firebase/firestoreService';


const RegenerateBlogPostInputSchema = z.object({
  userId: z.string().describe('The ID of the user generating the blog.'),
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for the blog post.'),
  secondaryKeyword: z.string().describe('The secondary keyword for the blog post.'),
  tone: z
    .enum(['Professional', 'Conversational', 'Informative', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Academic', 'Empathetic', 'Storytelling'])
    .describe('The tone of the blog post.'),
  targetWordCount: z
    .number()
    .describe('The target word count for the blog post.'),
  knowledgeBaseFileContent: z.string().optional().describe('Content from the uploaded knowledge base .txt file.'),
  brandGuidelinesFileContent: z.string().optional().describe('Content from the uploaded brand guidelines .txt file.'),
  referenceUrls: z.string().optional().describe('A string containing multiple URLs (one per line) for research.'),
  blogStructure: z.string().optional().describe('An optional outline of the blog post with H1, H2, H3, H4 headings. The AI will follow this structure.'),
  existingHtmlContent: z.string().optional().describe('The existing HTML content of the blog post to regenerate or refine (if available).'),
});
export type RegenerateBlogPostInput = z.infer<typeof RegenerateBlogPostInputSchema>;

const RegenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('A concise and SEO-friendly meta title (50-60 chars).'),
  metaDescription: z.string().describe('A compelling meta description (150-160 chars).'),
  blogPostContent: z.string().describe('The regenerated blog post content in HTML format.'),
  referenceFetchResults: z.array(z.object({
    url: z.string().url(),
    htmlContent: z.string().optional(),
    error: z.string().optional()
  })).optional().describe('Results of fetching reference URLs.'),
});
export type RegenerateBlogPostOutput = z.infer<typeof RegenerateBlogPostOutputSchema>;

const InternalRegeneratePromptInputSchema = RegenerateBlogPostInputSchema.omit({ userId: true }).extend({
  scrapedReferenceStructures: z.string().optional().describe('Combined text content from reference URLs.'),
  isInformativeTone: z.boolean().optional().describe('Flag indicating if the tone is informative.'),
  isProfessionalTone: z.boolean().optional().describe('Flag indicating if the tone is professional.')
});
type InternalRegeneratePromptInput = z.infer<typeof InternalRegeneratePromptInputSchema>;


export async function regenerateBlogPost(
  input: RegenerateBlogPostInput
): Promise<RegenerateBlogPostOutput> {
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
                console.warn(`[regenerateBlogPost] Invalid URL skipped: ${url}`);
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
              console.error(`[regenerateBlogPost] Fetch execution failed for ${url}:`, e);
              return { url, error: `Tool execution failed: ${e.message || String(e)}` };
          }
      });
      const results = await Promise.all(fetchPromises);
      
      const savePromises: Promise<any>[] = [];

      results.forEach(result => {
        referenceFetchResults.push(result);
        if (result.htmlContent && !result.error) {
          let textContent = result.htmlContent;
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

    const promptInput: InternalRegeneratePromptInput = {
      ...input,
      referenceUrls: input.referenceUrls,
      scrapedReferenceStructures: finalScrapedContentsForPrompt,
      existingHtmlContent: input.existingHtmlContent,
      isInformativeTone: input.tone === 'Informative',
      isProfessionalTone: input.tone === 'Professional',
    };
    
    const flowResult = await regenerateBlogPostFlow(promptInput);
    return { ...flowResult, referenceFetchResults: referenceFetchResults.length > 0 ? referenceFetchResults : undefined };
  } catch (error: any) {
      console.error('[regenerateBlogPost] Top-level error during blog post regeneration:', error);
      // Forward the detailed error message from the flow
      throw new Error(`Failed to regenerate blog post: ${error.message || 'An unexpected server error occurred.'}`);
  }
}

const regeneratePrompt = ai.definePrompt({
  name: 'regenerateBlogPostPrompt',
  input: {schema: InternalRegeneratePromptInputSchema},
  output: {schema: RegenerateBlogPostOutputSchema.omit({ referenceFetchResults: true })},
  config: { temperature: 0.6, maxOutputTokens: 8192 },
  prompt: `You are an expert researcher, blog writer, SEO specialist and editor. Your task is to regenerate a high-value, information-dense, human-like blog post that closely matches the requested word count.

Blog Title: "{{{blogTitle}}}"
Primary Keyword: "{{{primaryKeyword}}}"
Secondary Keyword: "{{{secondaryKeyword}}}"
Target Word Count: {{{targetWordCount}}} words. This is a HARD TARGET. The finished article body (visible text, excluding HTML tags) MUST land within ±5% of {{{targetWordCount}}} words. Expand with researched substance, not filler.
Tone: {{{tone}}}

{{#if existingHtmlContent}}
Existing HTML Content to Regenerate/Refine:
<details>
  <summary>Click to view Existing HTML Content</summary>
  <pre>{{{existingHtmlContent}}}</pre>
</details>
Your task is to rewrite this existing content based on the other parameters. If the existing content is very short or just a placeholder, generate new content.
{{/if}}

{{#if referenceUrls}}
Reference Blog URLs (for context):
{{{referenceUrls}}}
{{/if}}

{{#if scrapedReferenceStructures}}
PRIORITY RESEARCH MATERIAL: Use the following scraped reference content as primary research. Synthesise and go deeper than these sources for higher informational gain. Do NOT copy wording.
<scraped_content>
{{{scrapedReferenceStructures}}}
</scraped_content>
{{/if}}

{{#if blogStructure}}
MANDATORY STRUCTURE: You MUST follow this exact blog structure when regenerating the content. Generate content under each heading provided below. Do not deviate from this outline.
<blog_structure>
{{{blogStructure}}}
</blog_structure>
{{/if}}

## 0. Research & Informational Gain (MANDATORY — HIGHEST PRIORITY)
1. Research the topic deeply: mechanisms, steps, comparisons, risks, use cases, myths, advanced tips and FAQs.
2. Every section must add non-obvious value — concrete examples, numbers, processes or decision criteria.
3. Prefer actionable detail over generic advice. No filler to hit length.

## I. Core Writing & Humanization Style (MANDATORY - APPLY SIMULTANEOUSLY)
1.  **Comprehensive Coverage & Structure:** Intentionally cover every single relevant subtopic and question related to the primary keyword. Don't leave gaps. Use descriptive H2s and H3s that directly mirror these subtopics and questions.
2.  **Deep & Helpful Answers:** Provide genuinely helpful, detailed, and accurate answers to each question within its relevant section. Go beyond superficial definitions. Focus on user intent for each section. Include data, numbers, and statistics where possible.
3.  **Signal Expertise & Trust (E-E-A-T):** Cite sources or expert opinions where relevant. Use clear formatting (bullet points, bold text).
    {{#if isInformativeTone}}
    **STRICT PERSPECTIVE RULE:** For the 'Informative' tone, you MUST write from a third-person perspective (e.g., "The company provides...", "The research shows...", "Users can benefit by..."). Do NOT use first-person language like "I", "we", "our", or "my". The voice should be that of an objective, authoritative organization, not an individual.
    {{else}}
    {{#if isProfessionalTone}}
    **STRICT PERSPECTIVE RULE:** Demonstrate experience through evidence, worked examples and practitioner detail rather than personal stories. Do NOT use "I", "my" or diary-style anecdotes. A restrained editorial "we" is acceptable when referring to standard practice.
    {{else}}
    Use authenticity boosters like personal anecdotes (e.g., "From my testing, I found that...") to demonstrate experience.
    {{/if}}
    {{/if}}
4.  **Burstiness & Rhythm:** You MUST vary sentence structure dramatically. Mix short, punchy sentences (3-6 words) with longer, more complex ones (15-22 words) to create a natural, engaging rhythm. Avoid a monotonous, robotic flow.
5.  **Semantic Richness:** Naturally weave in synonyms and related terms throughout the text.
6.  **Mandatory FAQ Section:** At the end of the article, you MUST include a section with an \`<h2>Frequently Asked Questions (FAQ)</h2>\` heading. Generate 5-10 relevant questions and their concise answers based on the topic.

{{#if isProfessionalTone}}
## I-B. Professional Tone Playbook (MANDATORY — OVERRIDES ANY CASUAL GUIDANCE ABOVE)
1.  **Voice:** Write as a senior practitioner briefing an informed business reader. Confident, measured and credible. No hype and no salesy language.
2.  **Polished prose:** Every paragraph must read cleanly when spoken aloud. Use precise verbs and concrete nouns. Cut hedging, rambling asides and throwaway remarks.
3.  **Smooth flow:** Each paragraph must follow logically from the previous one, so the article reads as one continuous argument.
4.  **No casual register:** No slang, colloquialisms, jokes, sarcasm, exclamation marks or emoji.
5.  **Contractions:** Use sparingly. Prefer full forms in explanatory sentences.
6.  **Readable structure:** Short paragraphs of two to four sentences. Descriptive headings. Lists only where they aid scanning.
7.  **Still human:** Vary sentence length for rhythm and avoid corporate boilerplate, but never at the cost of clarity or composure.
{{/if}}

## II. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)
- **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (₹ or INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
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
    - The main blog title (H1) MUST be: <h1>{{{blogTitle}}}</h1>.
    - All standard paragraphs of text MUST be enclosed within their own individual \`<p>...\</p>\` HTML tags.
    - Use <ul> or <ol> for lists, with <li> tags for each list item.
2.  **Meta Tags:** Generate an SEO-friendly meta title (50-60 characters) and a compelling meta description (150-160 characters).
3.  **Tone:** Adhere strictly to the '{{{tone}}}' tone.
4.  **Word Count Checkpoint (CRITICAL):** Count body words before returning. Final content MUST be within ±5% of {{{targetWordCount}}} words.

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


const regenerateBlogPostFlow = ai.defineFlow(
  {
    name: 'regenerateBlogPostFlow',
    inputSchema: InternalRegeneratePromptInputSchema,
    outputSchema: RegenerateBlogPostOutputSchema.omit({ referenceFetchResults: true }),
  },
  async (promptInput: InternalRegeneratePromptInput) => {
    try {
      // The prompt has been updated to include humanization rules, so only one AI call is needed.
      const response = await runWithAiRetry('regenerateBlogPostFlow', ({ model }) =>
        regeneratePrompt(promptInput, { model })
      );
      if (!response || !response.output || !response.output.blogPostContent) {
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
      // Throw a new error that includes the detailed message, which will be caught by the calling function.
      throw new Error(detailMessage);
    }
  }
);
