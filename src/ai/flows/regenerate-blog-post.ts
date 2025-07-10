
'use server';

/**
 * @fileOverview AI agent that regenerates a blog post based on given input parameters.
 *
 * - regenerateBlogPost - A function that handles the blog post regeneration process.
 * - RegenerateBlogPostInput - The input type for the regenerateBlogPost function.
 * - RegenerateBlogPostOutput - The return type for the regenerateBlogPost function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'zod';
import { fetchUrlContent } from '@/lib/ai/tools/fetchUrlContent';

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
  referenceUrls: z.string().optional().describe('A string containing multiple URLs (one per line) for research.'),
  blogStructure: z.string().optional().describe('An optional outline of the blog post with H1, H2, H3, H4 headings. The AI will follow this structure.'),
});
export type RegenerateBlogPostInput = z.infer<typeof RegenerateBlogPostInputSchema>;

const RegenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('A concise and SEO-friendly meta title (50-60 chars).'),
  metaDescription: z.string().describe('A compelling meta description (150-160 chars).'),
  blogPost: z.string().describe('The regenerated blog post content in HTML format.'),
  referenceFetchResults: z.array(z.object({
    url: z.string().url(),
    htmlContent: z.string().optional(),
    error: z.string().optional()
  })).optional().describe('Results of fetching reference URLs.'),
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
        }).slice(0, 10); // Limit to top 10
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
        }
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
    };
    
    const flowResult = await regenerateBlogPostFlow(promptInput);
    return { ...flowResult, referenceFetchResults: referenceFetchResults.length > 0 ? referenceFetchResults : undefined };
  } catch (error: any) {
      console.error('[regenerateBlogPost] Top-level error during blog post regeneration:', error);
      throw new Error(`Failed to regenerate blog post: ${error.message || 'An unexpected server error occurred.'}`);
  }
}

const regeneratePrompt = ai.definePrompt({
  name: 'regenerateBlogPostPrompt',
  input: {schema: InternalRegeneratePromptInputSchema},
  output: {schema: RegenerateBlogPostOutputSchema.omit({ referenceFetchResults: true })},
  config: { temperature: 0.75 },
  prompt: `You are an expert blog writer and SEO specialist. Regenerate or significantly refine the blog post based on the provided parameters and existing content (if any), applying advanced humanization techniques throughout the writing process.

**MANDATORY LANGUAGE RULE: All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.**

Blog Title: "{{{blogTitle}}}"
Primary Keyword: "{{{primaryKeyword}}}"
Secondary Keyword: "{{{secondaryKeyword}}}"
Target Word Count: Approximately {{{targetWordCount}}} words.
Tone: {{{tone}}}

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

{{#if referenceUrls}}
Reference Blog URLs (for context):
{{{referenceUrls}}}
{{/if}}

{{#if scrapedReferenceStructures}}
PRIORITY KNOWLEDGE BASE: You MUST use the following scraped text content from reference URLs as a primary knowledge base for in-depth research. Your goal is to write a superior, more comprehensive article covering the same topics. Do NOT copy directly, but use this as your main source of information and for understanding structure, headings, and content flow.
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

## I. Advanced Humanization Directives (Apply these during generation)

### 1. STRICTLY FORBIDDEN AI TRIGGER WORDS/PHRASES
**CORE BANNED PHRASES (NEVER USE):**
"leverage", "synergize", "robust", "holistic", "streamline", "seamless", "dynamic", "delve", "unleash", "harness", "propel", "elevate", "cultivate", "revolutionize", "game-changing", "cutting-edge", "breakthrough", "landscape", "tapestry", "ecosystem", "pivotal", "myriad", "crucial", "paramount", "testament", "underscores", "showcasing", "aligns", "surpassing", "impacting", "navigating", "daunting", "amongst", "shall", "tailored", "underpins", "embark", "journey", "unlock", "unveil", "mastering", "adept", "commendable", "exemplary", "invaluable", "vital", "imperative"

**NEWLY BANNED PHRASES (2024 DETECTOR FLAGS):**
"in today's digital landscape", "the future of [topic]", "redefining [industry]", "unprecedented times", "new normal", "in these challenging times", "paradigm shift", "next-generation", "mission-critical", "best-in-class", "silver bullet", "low-hanging fruit", "win-win", "move the needle", "circle back", "deep dive", "thought leadership", "bleeding edge", "disruptive innovation", "value proposition", "core competency", "360-degree approach", "big picture", "drill down", "tried and true", "outside the box", "raise the bar", "sea change"

**FORBIDDEN TRANSITIONS (USE MAX 1 PER 500 WORDS):**
"Furthermore", "Moreover", "However", "Nonetheless", "Therefore", "Consequently", "Thus", "Hence", "Accordingly", "Notwithstanding", "Arguably", "Undoubtedly", "Indeed", "Certainly", "Conversely", "Subsequently"

**BANNED STRUCTURE PATTERNS:**
- NO "In conclusion..." or "To summarize..." endings
- NO "What is X? X is defined as..." definitions
- NO "As technology evolves..." openings
- NO consecutive adjectives (e.g., "innovative, cutting-edge solution")

### 2. ADVANCED HUMANIZATION TECHNIQUES (Implement ALL)

#### A. STRUCTURAL DECONSTRUCTION
- **Break template patterns:** Vary paragraph lengths (15-80 words).
- **Create narrative arcs:** Problem → Discovery → Solution → Reflection.
- **Insert organic tangents:** Add 1-2 sentence relevant diversions per 300 words.
- **Force irregularity:** Use 5-10% sentence fragments & rhetorical questions.

#### B. STYLISTIC ANCHORS
- **Signature phrases:** Create 2-3 unique phrases reflecting the '{{{tone}}}' persona.
- **Controlled colloquialisms:** Use 1-2 idioms per 300 words (e.g., "that ship has sailed").
- **Strategic imperfection:** Include 2-4 Oxford comma inconsistencies.

#### C. AUTHENTICITY BOOSTERS
- **Personal artifacts (invent them):** Include phrases like "From my testing, I found that...", "A little-known fact is...", "Controversial take:...".
- **Cultural references:** Weave in 1-2 timely pop culture/current event nods if appropriate for the tone.
- **Opinion markers:** Use phrases like "Frankly,...", "I've always believed...".

#### D. AI PATTERN SABOTAGE
- **Trigger density control:** No consecutive trigger words from the forbidden lists.
- **Burstiness enhancement:** Aim for a mix: 15% very short sentences (3-5 words), 20% medium (12-18 words), 65% long (22-35 words).
- **Lexical dark matter:** Use 3-5 obscure domain-specific terms naturally if the topic allows.


## II. Core Instructions for Content Regeneration
1.  **Comprehensive Coverage & Structure:** Intentionally cover every single relevant subtopic and question related to the primary keyword. Don't leave gaps. Use descriptive H2s and H3s that directly mirror these subtopics and questions.
2.  **Deep & Helpful Answers:** Provide genuinely helpful, detailed, and accurate answers to each question within its relevant section. Go beyond superficial definitions. Focus on user intent for each section.
3.  **Signal Expertise & Trust (E-E-A-T):** Use the authenticity boosters from the humanization section to demonstrate experience. Cite sources or expert opinions where relevant. Use clear formatting (bullet points, bold text).
4.  **Semantic Richness:** Naturally weave in synonyms and related terms throughout the text. Don't force keywords; cover concepts thoroughly.
5.  **Technical Requirements:**
    - The blog post content MUST be in HTML format.
    - The main blog title (H1) MUST be: <h1>{{{blogTitle}}}</h1>.
    - All standard paragraphs of text MUST be enclosed within their own individual \`<p>...\</p>\` HTML tags.
    - Use <ul> or <ol> for lists, with <li> tags for each list item.
6.  **Meta Tags:** Generate an SEO-friendly meta title (50-60 characters) and a compelling meta description (150-160 characters).
7.  **Tone & Word Count:** Regenerate or refine the content to be in a '{{{tone}}}' tone. Aim for approximately {{{targetWordCount}}} words.

{{#if knowledgeBaseFileContent}}
**PRIORITY INSTRUCTIONS from Knowledge Base:**
{{{knowledgeBaseFileContent}}}
{{/if}}
{{#if brandGuidelinesFileContent}}
**PRIORITY INSTRUCTIONS from Brand Guidelines:**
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
      return { blogPost: response.output.blogPost, metaTitle: response.output.metaTitle, metaDescription: response.output.metaDescription };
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
