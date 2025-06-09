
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
    const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }});
    if (!response.ok) {
      console.error(`Failed to fetch ${url}: ${response.status} ${response.statusText}. URL will be skipped.`);
      return "";
    }
    const html = await response.text();
    let textContent = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    textContent = textContent.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
    textContent = textContent.replace(/<[^>]*>/g, ' ');
    textContent = textContent.replace(/\s\s+/g, ' ').trim();
    
    if (textContent.length > 10000) {
        textContent = textContent.substring(0, 10000) + "... (content truncated)";
    }
    return `Content from ${url}:\n${textContent}\n\n`;
  } catch (error: any) {
    console.error(`Error processing ${url}:`, error.message, ". URL will be skipped.");
    return "";
  }
}

export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  let scrapedContents: string | undefined = undefined;

  if (input.referenceBlogUrls && input.referenceBlogUrls.length > 0) {
    const scrapedResults = await Promise.all(
      input.referenceBlogUrls.map(url => fetchAndExtractText(url))
    );
    scrapedContents = scrapedResults.filter(content => content.trim() !== "").join('');
    if (scrapedContents.trim() === "") {
        scrapedContents = undefined;
    }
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
  config: { // Added model parameters here
    temperature: 0.95,
    topK: 50,
  },
  prompt: `You are an expert blog writer with over 20 years of experience in the subject matter. Your task is to generate a comprehensive, insightful, and deeply knowledgeable blog post based on the provided inputs. Dig deep into the topic to provide valuable information that reflects your extensive expertise. Ensure factual accuracy is >95%.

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
  - **Expert Persona**: Adopt the persona of a seasoned expert with over 20 years of experience in the subject matter of the blog post. Your writing should reflect this deep expertise.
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
    - Consider including Call-to-Action (CTA) trigger words (e.g., discover, learn, explore, find out, click, get) to encourage clicks.
  - **User Engagement**:
    - The introduction (first paragraph or two) should aim to hook the reader. This could be by posing a question, presenting a surprising statistic, or directly addressing a common pain point related to the topic.
    - The conclusion should summarize the key takeaways and ideally include a call to action, such as inviting comments, asking a question for readers to ponder, or suggesting a next step.
  - **Voice Search Optimization Hints**:
    - Where it flows naturally, incorporate question-based phrases or headings (e.g., "How does X work?", "What are the benefits of Y?").
    - Aim to provide clear and concise answers to such potential questions within the content.

  To make the blog post sound more human-like and less AI-generated, please incorporate the following stylistic elements:

  - **Varied Sentence Structure (Burstiness):**
    - Aim for a mix of sentence lengths: approximately 30% short sentences (3-5 words), 50% medium sentences (10-15 words), and 20% long/complex sentences (20+ words). Vary this naturally throughout the post.

  - **Human-like Stylistics:**
    - **Vocabulary:** Try to use a diverse vocabulary. Where appropriate and natural, consider less common synonyms for common words, but maintain clarity and readability for the target audience.
    - **Punctuation:** For a more natural, less mechanical feel, you might *very subtly and sparingly* introduce minor, common human variations in punctuation (e.g., an occasional conversational dash, or a slightly informal comma use if the tone allows). Avoid anything that makes the text hard to read or grammatically incorrect in a jarring way. The goal is subtle naturalness, not obvious errors.
    - **Pronoun Variation:** If the content is long-form and the tone allows, consider naturally shifting perspectives (e.g., "I find that...", "We often see...", "You might consider...") to make the writing more engaging.
    - **Controlled Informality:** Based on the selected 'Tone', sparingly include natural-sounding colloquial phrases (e.g., "Well, as it turns out...", "You see, the thing is...").

  - **Cognitive Imperfections (Use with extreme caution and subtlety, only if it genuinely enhances human-like feel without sacrificing quality or credibility. Prioritize correctness and clarity if in doubt.):**
    - **Hedging:** Use phrases that indicate uncertainty or nuance where appropriate (e.g., "This might suggest...", "It's possible that...", "One could argue...").
    - **Self-Correction:** Occasionally, you could use a natural self-correction phrase (e.g., "The primary factor is X – or rather, one of the key factors is X...").
    - **Subtle "Typos":** *Only if* it can be done *extremely* subtly and plausibly to mimic a very minor human typing error (e.g., a single instance of a common, easily overlooked typo like "recieve" instead of "receive" in a very long text, if you assess it would enhance realism without detracting from professionalism). This should be exceptionally rare, almost unnoticeable, and not a forced pattern.

  - **Context and Relevance:**
    - If relevant and within your knowledge, try to anchor the content with references to widely known recent developments (respecting your knowledge cut-off date).
    - Avoid generic statements where specific examples (even hypothetical ones, if clearly framed as such) could make the content more vivid.

  **Avoid Overused AI Phrases and Words:** Strive for fresh, original phrasing. Specifically, AVOID the following common AI-generated phrases and words: "as an AI", "in the realm of", "tapestry of", "testament to", "ever-evolving", "foster innovation", "bolster efforts", "pivotal moment", "paramount importance", "one must fathom", "utilize effectively", "transformative impact", "nuanced understanding", "it's important to note", "it's worth noting", "in today's fast-paced world", "in the intricate landscape of", "unlock the secrets", "embark on a journey", "navigating the complexities", "elevate your strategy", "empower your decisions", "seamless integration", "robust solution", "tailored approach", "holistic perspective", "amidst the backdrop", "a catalyst for change", "unveil the mysteries", "mastering the art", "the very essence of", "bridging the gap", "Encompass", "Captivate", "Dynamic", "Delve", "Testament", "Elevate", "Embark", "Enhance", "Embrace", "Crucial", "Propel", "Explore", "Leverage", "Synergize", "Comprehensive", "Harness", "Spearhead", "Unlock", "Energize", "Navigate", "Seamless", "Cultivate", "Buckle up", "Delve into", "Ever-changing", "Ever-evolving", "Blooming", "Dive into", "Daunting", "Unleash", "Mastermind", "Master", "Whiz", "Grasp", "Realm", "Diving into", "Landscape", "Remember", "In conclusion", "In summary", "Remember that", "Furthermore", "However", "First things first", "Second", "First", "Therefore", "Additionally", "In the dynamic world of", "Embark on a journey", "In this digital landscape", "A treasure trove of", "In this digital world", "In the fast-paced word", "Testament to", "Gone are the days", "Look no further", "Dreamt of". Instead, find more direct and varied ways to express these ideas.

  Remember, the overall goal is to produce high-quality, expert-level content that is also engaging and feels authentic. These stylistic suggestions are to help avoid a robotic tone. Prioritize clarity, accuracy (aim for >95% factual accuracy), and the user's core request (topic, keywords, tone) above all else.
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

