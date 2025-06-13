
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
  referenceFetchResults: z.array(z.object({ 
    url: z.string().url(), 
    htmlContent: z.string().optional(), 
    error: z.string().optional() 
  })).optional().describe('Results of fetching reference URLs, including any errors.'),
});

export type GenerateBlogPostOutput = z.infer<typeof GenerateBlogPostOutputSchema>;

async function fetchAndExtractText(url: string): Promise<{url: string, htmlContent?: string, error?: string}> {
  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }});
    if (!response.ok) {
      const errorMsg = `Failed to fetch ${url}: ${response.status} ${response.statusText}. URL will be skipped.`;
      console.error(errorMsg);
      return { url, error: errorMsg };
    }
    const html = await response.text();
    let textContent = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
    textContent = textContent.replace(/<[^>]*>/g, ' ');
    textContent = textContent.replace(/\s\s+/g, ' ').trim();
    
    if (textContent.length > 10000) {
        textContent = textContent.substring(0, 10000) + "... (content truncated)";
    }
    return { url, htmlContent: `Content from ${url}:\n${textContent}\n\n` };
  } catch (error: any) {
    const errorMsg = `Error processing ${url}: ${error.message}. URL will be skipped.`;
    console.error(errorMsg);
    return { url, error: errorMsg };
  }
}

export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  const referenceFetchResults: Array<{url: string, htmlContent?: string, error?: string}> = [];
  let accumulatedScrapedHtml: string = ""; // Initialize as an empty string, always a string

  if (input.referenceBlogUrls && input.referenceBlogUrls.length > 0) {
    const fetchPromises = input.referenceBlogUrls.map(url => fetchAndExtractText(url));
    const results = await Promise.all(fetchPromises);
    
    results.forEach(result => {
      referenceFetchResults.push(result);
      if (result.htmlContent) { // result.htmlContent is string | undefined
        accumulatedScrapedHtml += result.htmlContent; // Append to the string
      }
    });
  }

  // Process the accumulatedScrapedHtml to determine the final value for the prompt
  let finalScrapedContentsForPrompt: string | undefined = undefined;
  // .trim() is called on accumulatedScrapedHtml, which is guaranteed to be a string
  if (accumulatedScrapedHtml.trim() !== "") {
    finalScrapedContentsForPrompt = accumulatedScrapedHtml;
  }
  
  const promptInput: InternalGenerateBlogPostPromptInput = {
    ...input,
    scrapedReferenceStructures: finalScrapedContentsForPrompt, // This is string | undefined
  };

  const flowResult = await generateBlogPostFlow(promptInput);
  return { ...flowResult, referenceFetchResults: referenceFetchResults.length > 0 ? referenceFetchResults : undefined };
}

const generateBlogPostPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: InternalGenerateBlogPostPromptInputSchema},
  output: {schema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true })}, // AI doesn't generate fetch results
  config: { 
    temperature: 0.95,
    topK: 50,
  },
  prompt: `You are an expert blog writer with deep experience in the subject matter. Your task is to generate a comprehensive, insightful, and knowledgeable blog post based on the provided inputs. Write from a first-person perspective ("I," "my," "me"). Dig deep into the topic to provide valuable information that reflects your expertise. Ensure factual accuracy is >95%.

  Based on the following input, generate a blog post.

  Blog Title: {{{blogTitle}}}
  Primary Keyword: {{{primaryKeyword}}}
  Secondary Keyword: {{{secondaryKeyword}}}
  Tone: {{{tone}}}
  Target Word Count: {{{targetWordCount}}}

  {{#if referenceBlogUrls.length}}
  Reference Blog URLs (for context, some may have been skipped if fetching failed):
  {{#each referenceBlogUrls}}
  - {{{this}}}
  {{/each}}
  {{/if}}

  {{#if scrapedReferenceStructures}}
  Scraped Text Content from Reference URLs (use this to understand their structure, headings, and content flow for inspiration. Do NOT copy directly, but emulate the organizational style if appropriate for the new topic):
  {{{scrapedReferenceStructures}}}
  {{else}}
  {{#if referenceBlogUrls.length}}
  (No content could be scraped from the provided reference URLs, or they were not parseable. Proceeding without structural reference from them.)
  {{/if}}
  {{/if}}

  {{#if knowledgeBase}}
  User-Provided Knowledge Base (Specific SEO instructions/content guidelines to prioritize):
  {{{knowledgeBase}}}
  {{/if}}

  {{#if brandGuidelines}}
  User-Provided Brand Guidelines (Specific compliance rules/brand voice to prioritize):
  {{{brandGuidelines}}}
  {{/if}}

  General Instructions for HTML Output:
  - The blog post content MUST be in HTML format.
  - The main blog title (H1) MUST be identical to the "Blog Title" input: <h1>{{{blogTitle}}}</h1>.
  - **CRITICAL HTML STRUCTURE RULES:**
    - Use H2, H3, and H4 tags **EXCLUSIVELY** for section and sub-section headings.
    - **DO NOT EVER** use H1, H2, H3, or H4 tags for regular paragraph text. All standard paragraphs of text (i.e., blocks of sentences that are not headings or list items) **MUST** be enclosed within their own individual \`<p>...\</p>\` HTML tags. Each paragraph needs its own opening \`<p>\` and closing \`</p>\`. This is essential for correct styling and readability.
  - Use <ul> or <ol> for lists, with <li> tags for each list item.
  - If 'Scraped Text Content from Reference URLs' was provided, analyze its structure (e.g., how it uses headings, sections, lists, paragraph flow) and try to emulate a similar high-level organizational style in your generated blog post. Adapt this structure to the new blog title and keywords. Do not copy content directly from the references.
  - Include HTML comment placeholders for images/videos/internal links like <!-- IMAGE_PLACEHOLDER: Suggested image of a cat playing with yarn --> or <!-- INTERNAL_LINK_PLACEHOLDER: Link to relevant existing blog post about X -->.
  - Generate an SEO-friendly meta title (50-60 characters).
  - Generate a compelling meta description (150-160 characters).

  Detailed SEO and Content Generation Guidelines:
  - **Expert Persona & First-Person Perspective**: Adopt the persona of a seasoned expert. Write consistently in the first person ("I," "my," "me"). Your writing should reflect deep expertise, personal insights, and opinions.
  - **In-depth Content**: Ensure the content is thorough, insightful, and goes beyond surface-level explanations. Dig deeper into the topic to provide valuable and comprehensive information.
  - **Keyword Strategy**:
    - Ensure the primary keyword ("{{{primaryKeyword}}}") is prominently placed in the main blog title (H1).
    - Ensure the primary keyword ("{{{primaryKeyword}}}") appears in the first paragraph of the blog content.
    - Ensure the primary keyword ("{{{primaryKeyword}}}") is present in at least one H2 or H3 subheading.
    - Aim for a natural primary keyword ("{{{primaryKeyword}}}") density of approximately 0.5% to 1.5% throughout the content. Avoid keyword stuffing.
    - Integrate the secondary keyword ("{{{secondaryKeyword}}}") naturally within the content, including in subheadings if appropriate.
  - **Title Optimization (for Meta Title and Blog H1 Title)**:
    - The main blog title (H1) should be exactly: {{{blogTitle}}}.
    - For the Meta Title:
        - Ensure the primary keyword ("{{{primaryKeyword}}}") is ideally within the first few words.
        - Meta Title length should be 50-60 characters.
        - Consider including power words (e.g., ultimate, guide, proven, essential, complete, expert, comprehensive) if they fit naturally.
        - Consider using brackets or parentheses (e.g., "[New Guide]", "(Updated)") for emphasis or to highlight timeliness, if appropriate.
  - **Content Quality**:
    - Content length should be around the 'Target Word Count' ({{{targetWordCount}}}), focusing on comprehensive coverage of the topic.
    - Paragraphs should generally be 1-4 sentences long to enhance readability. Vary sentence length within paragraphs. Each paragraph MUST be wrapped in <p> tags.
    - Use H2 and H3 subheadings to break up content logically, aiming for a subheading roughly every 250-300 words or per major section.
  - **Meta Description**:
    - Meta description length must be between 150 and 160 characters.
    - Include the primary keyword ("{{{primaryKeyword}}}") naturally within the meta description.
    - Consider including Call-to-Action (CTA) trigger words (e.g., discover, learn, explore, find out, click, get) to encourage clicks from search results.
  - **User Engagement & Introduction**:
    - The introduction (first paragraph or two) should aim to hook the reader. Try to start with a compelling statistic or a personal anecdote using "I." For example: "I took a look at the latest data, and it shows..." or "In my experience, I've found that..."
    - The conclusion should summarize the key takeaways and ideally include a call to action, such as inviting comments, asking a question for readers to ponder, or suggesting a next step.
  - **Voice Search Optimization Hints**:
    - Where it flows naturally, incorporate question-based phrases or headings (e.g., "How does X work?", "What are the benefits of Y?").
    - Aim to provide clear and concise answers to such potential questions within the content.

  **Instructions for a More Human-Like, Less "AI" Writing Style:**
  - **Strong, Direct Language**: Use assertive language. For example, prefer "will" or "is essential" over "can," "might," or "could" when expressing strong points or recommendations from your expert perspective.
  - **Simple English**: Prioritize clear, straightforward language. Avoid overly complex, academic, or obscure vocabulary unless it's common jargon in the specific field you're writing about. The goal is accessibility and directness.
  - **First-Person Narrative & Emotion**: Consistently write from the first-person perspective ("I," "my," "me"). Weave in your personal opinions, experiences, and, where appropriate, emotions (e.g., "I was surprised to find...", "It's frustrating when...", "I'm excited about...").
  - **Punctuation Style**:
    - Generally avoid placing a comma before "and" in a simple series (avoid the Oxford comma), unless necessary for clarity.
    - Limit the use of em-dashes (—). Prefer alternative punctuation or sentence structures if possible.
    - **Subtle Imperfections**: To make the text feel less polished and more human, *very sparingly and subtly*, you might introduce a *minor, plausible* punctuation error (e.g., a slightly misplaced comma, a run-on sentence that still reads naturally) OR a *minor, plausible typo* (e.g., "recieve" for "receive", "seperate" for "separate" - use extremely common misspellings only, and no more than 1-2 in the entire article if it's long). These should be almost unnoticeable and not detract from readability or professionalism. If in doubt, prioritize correctness. The goal is subtle realism, not sloppiness.
  - **Sentence Variation (Burstiness)**:
    - Aim for a mix of sentence lengths: approximately 30% short sentences (3-7 words), 50% medium sentences (10-18 words), and 20% long/complex sentences (20+ words). Vary this naturally throughout the post. This creates a more dynamic rhythm.
  - **Avoid Hesitation & Fillers**: Write with confidence. Avoid weak filler words (e.g., "um," "uh," "sort of," "kind of," "basically," "actually" when used as a filler) and excessive hedging unless genuinely expressing uncertainty as part of your expert opinion.
  - **Conversational Elements (Balanced)**: While avoiding weak fillers, you can still incorporate a natural, engaging tone suitable for a blog. This includes:
    - **Humor/Sarcasm**: If appropriate for the topic and {{{tone}}}, feel free to inject humor or sarcasm, especially from your first-person expert viewpoint.
    - **Cultural/Temporal References**: If relevant, naturally weave in references to current events, widely known recent developments (respecting your knowledge cut-off date), or common cultural touchstones to make the content feel more grounded and timely.
  - **Expressing Nuance**: While being direct, you can still express uncertainty or mixed opinions from your expert perspective, e.g., "While some data suggests X, my experience points more towards Y," or "It's a complex issue with valid arguments on both sides, but I lean towards..."
  - **Verb Forms**: Generally prefer simpler verb constructions where they fit the direct tone (e.g., "continue" instead of "continuing" if it makes the sentence more active or concise).

  **Avoid Overused AI Phrases and Words:** Strive for fresh, original phrasing. Specifically, AVOID the following common AI-generated phrases and words: "as an AI", "in the realm of", "tapestry of", "testament to", "ever-evolving", "foster innovation", "bolster efforts", "pivotal moment", "paramount importance", "one must fathom", "utilize effectively", "transformative impact", "nuanced understanding", "it's important to note", "it's worth noting", "in today's fast-paced world", "in the intricate landscape of", "unlock the secrets", "embark on a journey", "navigating the complexities", "elevate your strategy", "empower your decisions", "seamless integration", "robust solution", "tailored approach", "holistic perspective", "amidst the backdrop", "a catalyst for change", "unveil the mysteries", "mastering the art", "the very essence of", "bridging the gap", "Encompass", "Captivate", "Dynamic", "Delve", "Testament", "Elevate", "Embark", "Enhance", "Embrace", "Crucial", "Propel", "Explore", "Leverage", "Synergize", "Comprehensive", "Harness", "Spearhead", "Unlock", "Energize", "Navigate", "Seamless", "Cultivate", "Buckle up", "Delve into", "Ever-changing", "Ever-evolving", "Blooming", "Dive into", "Daunting", "Unleash", "Mastermind", "Master", "Whiz", "Grasp", "Realm", "Diving into", "Landscape", "Remember", "In conclusion", "In summary", "Remember that", "Furthermore", "However", "First things first", "Second", "First", "Therefore", "Additionally", "In the dynamic world of", "Embark on a journey", "In this digital landscape", "A treasure trove of", "In this digital world", "In the fast-paced word", "Testament to", "Gone are the days", "Look no further", "Dreamt of". Instead, find more direct and varied ways to express these ideas.

  Remember, the overall goal is to produce high-quality, expert-level content that is also engaging and feels authentic. Prioritize clarity, accuracy (aim for >95% factual accuracy), and the user's core request (topic, keywords, tone) above all else. The "human-like" stylistic choices should enhance, not detract from, the core message and expertise.
  `,
});

const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: InternalGenerateBlogPostPromptInputSchema,
    outputSchema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true }),
  },
  async (promptInput: InternalGenerateBlogPostPromptInput) => {
    try {
      const response = await generateBlogPostPrompt(promptInput);
      if (!response || !response.output) {
        console.error('generateBlogPostFlow: LLM did not return a valid output structure.');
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
      } else {
        try {
          detailMessage = JSON.stringify(error);
        } catch (e) {
          detailMessage = 'Failed to stringify error object during error handling.';
        }
      }
      throw new Error(`[generateBlogPostFlow] Failed to generate blog post. Detail: ${detailMessage}`);
    }
  }
);


    
