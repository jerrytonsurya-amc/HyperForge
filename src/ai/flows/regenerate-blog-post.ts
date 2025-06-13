
'use server';

/**
 * @fileOverview AI agent that regenerates a blog post based on given input parameters,
 * aiming for a human-like and engaging style, including meta title and description.
 *
 * - regenerateBlogPost - A function that handles the blog post regeneration process.
 * - RegenerateBlogPostInput - The input type for the regenerateBlogPost function.
 * - RegenerateBlogPostOutput - The return type for the regenerateBlogPost function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'genkit';
import { fetchUrlContentTool, type FetchUrlContentOutput } from '@/ai/tools/fetch-url-content-tool';

// Local definition for FetchUrlContentOutputSchema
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
  knowledgeBaseFileContent: z.string().optional().describe('Content from the uploaded knowledge base .txt file, providing SEO instructions or content guidelines.'),
  brandGuidelinesFileContent: z.string().optional().describe('Content from the uploaded brand guidelines .txt file, providing compliance rules, do\'s & don\'ts, or brand voice information.'),
  referenceUrl1: z.string().url().optional().or(z.literal('')).describe('Optional URL for the first reference blog post.'),
  referenceUrl2: z.string().url().optional().or(z.literal('')).describe('Optional URL for the second reference blog post.'),
  referenceUrl3: z.string().url().optional().or(z.literal('')).describe('Optional URL for the third reference blog post.'),
});
export type RegenerateBlogPostInput = z.infer<typeof RegenerateBlogPostInputSchema>;

const RegenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('A concise and SEO-friendly meta title for the regenerated blog post (around 50-60 characters), optimized for search engines and including the primary keyword if natural.'),
  metaDescription: z.string().describe('A compelling meta description for the regenerated blog post (around 150-160 characters) that summarizes the content, includes keywords naturally, and encourages clicks from search results.'),
  blogPost: z.string().describe('The regenerated blog post content in HTML format.'),
  referenceFetchResults: z.array(FetchUrlContentOutputSchema).optional().describe('Results of fetching reference URLs, including any errors.'),
});
export type RegenerateBlogPostOutput = z.infer<typeof RegenerateBlogPostOutputSchema>;


// Extended schema for initial draft prompt to include fetched HTML
const InitialRegeneratePromptInputSchema = RegenerateBlogPostInputSchema.extend({
  referenceBlogHtml1: z.string().optional().describe('HTML content of the first reference blog.'),
  referenceBlogHtml2: z.string().optional().describe('HTML content of the second reference blog.'),
  referenceBlogHtml3: z.string().optional().describe('HTML content of the third reference blog.'),
});
type InitialRegeneratePromptInput = z.infer<typeof InitialRegeneratePromptInputSchema>;

// Extended schema for revision prompt input
const ReviseRegeneratedPostInputSchema = InitialRegeneratePromptInputSchema.extend({
  blogPostToRevise: z.string().describe('The initial draft of the regenerated blog post to be revised for more human-like quality.'),
});
type ReviseRegeneratedPostInput = z.infer<typeof ReviseRegeneratedPostInputSchema>;


export async function regenerateBlogPost(
  input: RegenerateBlogPostInput
): Promise<RegenerateBlogPostOutput> {
  return regenerateBlogPostFlow(input);
}

const initialRegeneratePrompt = ai.definePrompt({
  name: 'regenerateBlogPostInitialDraftPrompt',
  input: {schema: InitialRegeneratePromptInputSchema},
  output: {schema: RegenerateBlogPostOutputSchema.omit({ referenceFetchResults: true })},
  prompt: `You are an expert blog writer. Your task is to regenerate a blog post that sounds natural and human-written, not like typical AI output.
Your response must be a JSON object matching the defined output schema. This includes the regenerated HTML blog post, an SEO-friendly meta title, and a compelling meta description.
The meta title and meta description should be crafted based on the blog's content, title, and keywords, aiming for optimal search engine visibility and click-through rates.

The blog post title is "{{{blogTitle}}}".

Key Parameters for the blog post itself:
- Primary Keyword: "{{{primaryKeyword}}}" (Incorporate naturally)
- Secondary Keyword: "{{{secondaryKeyword}}}" (Incorporate naturally)
- Tone: {{{tone}}}
- Target Word Count: Approximately {{{targetWordCount}}} words.

Writing Style Guidelines for the blog post:
- Write in an engaging, human-like style.
- Use simple English and avoid overly complex vocabulary.
- Vary sentence structures significantly. Avoid repetitive patterns and sentence beginnings.
- Generally, avoid placing a comma before 'and' in a list unless it's necessary for clarity (avoid Oxford comma where possible).
- Avoid using em dashes (—); try rephrasing or using other punctuation if a pause or separation is needed.
- Vary punctuation usage: for roughly every 10 punctuation marks you might typically use, consider naturally omitting about 2. This should not be predictable or make the text unreadable.
- For approximately every 100 words, try to subtly incorporate one minor, common grammatical imprecision that a human might naturally make. This should not be jarring or make the text difficult to understand.
- Incorporate rhetorical questions if they fit the context and engage the reader.
- Use expressive and vivid language.
- Aim for a conversational yet {{{tone}}} voice. Embody the E-E-A-T principles (Experience, Expertise, Authoritativeness, Trustworthiness). Specifically, write as if you have personally experienced the topic. If it feels natural and relevant to '{{{blogTitle}}}', weave in personal-sounding insights, brief relatable anecdotes, or observations that demonstrate practical understanding and real experience.
- Ensure the blog post incorporates both the primary and secondary keywords naturally.
- Aim to be close to the target word count.

{{#if knowledgeBaseFileContent}}
Consult the Knowledge Base for the blog post:
{{{knowledgeBaseFileContent}}}
{{/if}}

{{#if brandGuidelinesFileContent}}
Adhere to Brand Guidelines for the blog post:
{{{brandGuidelinesFileContent}}}
{{/if}}

{{#if referenceBlogHtml1}}
Reference Blog 1 HTML (for structural inspiration - DO NOT COPY TEXT):
<details>
  <summary>Click to view Reference Blog 1 HTML (analyze structure, headings, flow)</summary>
  <pre>{{{referenceBlogHtml1}}}</pre>
</details>
Remember: Analyze the structure (H1, H2, subheadings, flow) of this reference. Use this understanding to inform the *organization* of your new blog post. DO NOT copy text directly.
{{/if}}
{{#if referenceBlogHtml2}}
Reference Blog 2 HTML (for structural inspiration - DO NOT COPY TEXT):
<details>
  <summary>Click to view Reference Blog 2 HTML (analyze structure, headings, flow)</summary>
  <pre>{{{referenceBlogHtml2}}}</pre>
</details>
Remember: Analyze the structure (H1, H2, subheadings, flow) of this reference. Use this understanding to inform the *organization* of your new blog post. DO NOT copy text directly.
{{/if}}
{{#if referenceBlogHtml3}}
Reference Blog 3 HTML (for structural inspiration - DO NOT COPY TEXT):
<details>
  <summary>Click to view Reference Blog 3 HTML (analyze structure, headings, flow)</summary>
  <pre>{{{referenceBlogHtml3}}}</pre>
</details>
Remember: Analyze the structure (H1, H2, subheadings, flow) of this reference. Use this understanding to inform the *organization* of your new blog post. DO NOT copy text directly.
{{/if}}

Formatting for the 'blogPost' field (HTML):
**IMPORTANT: Format the entire blog post content using HTML tags.**
- Use <h1> for "{{blogTitle}}", then <h2>, <h3>, and <h4> for subsequent headings.
- Use <p> for paragraphs.
- Use <ul> with <li> for bullet points.
- Use <ol> with <li> for numbered lists.
- Use <strong>text</strong> for important text (preferred for bolding) or <b>text</b> for stylistically offset bold text. Do NOT use markdown like **text**.
- Do NOT use markdown syntax. Output pure HTML for the blog post.
      
`,
  config: {
    temperature: 0.8,
  },
});

const revisionRegeneratePrompt = ai.definePrompt({
  name: 'reviseRegeneratedPostPrompt',
  input: {schema: ReviseRegeneratedPostInputSchema},
  output: {schema: RegenerateBlogPostOutputSchema.omit({ referenceFetchResults: true })},
  prompt: `You are an expert editor. Your goal is to make the following regenerated blog post draft sound even more human-like and less robotic, and ensure its meta tags are optimal.
Your response must be a JSON object matching the defined output schema. This includes the revised HTML blog post, an SEO-friendly meta title, and a compelling meta description.

Original parameters:
Title: {{{blogTitle}}}
Primary Keyword: {{{primaryKeyword}}}
Secondary Keyword: {{{secondaryKeyword}}}
Tone: {{{tone}}}
Target Word Count: {{{targetWordCount}}}

Draft to revise:
{{{blogPostToRevise}}}

Your revision tasks for the blog post content:
- Significantly enhance its natural flow and human-like qualities.
- Ensure the tone is consistently {{{tone}}}.
- Use more engaging and vivid language, appropriate for the tone.
- If possible, make it sound more personal (e.g., by adding a brief illustrative example, a casual remark, or a relatable thought) without altering the core message or length too much.
- Ensure the primary keyword "{{{primaryKeyword}}}" and secondary keyword "{{{secondaryKeyword}}}" are naturally integrated.
- Adhere to the target word count of approximately {{{targetWordCount}}} words.
- Generate/Update the Meta Title: concise, SEO-friendly (50-60 chars), reflecting the revised content.
- Generate/Update the Meta Description: compelling summary (150-160 chars), reflecting the revised content, encouraging clicks.


Additional Humanization Stylistic Guidelines for Revision of the blog post content:
- Use simple English and avoid overly complex vocabulary.
- Make sentence structures more dynamic and less predictable.
- Generally, avoid placing a comma before 'and' in a list unless it's necessary for clarity (avoid Oxford comma where possible).
- Avoid using em dashes (—); try rephrasing or using other punctuation if a pause or separation is needed.
- Vary punctuation usage: for roughly every 10 punctuation marks you might typically use, consider naturally omitting about 2. This should not be predictable or make the text unreadable.
- For approximately every 100 words, try to subtly incorporate one minor, common grammatical imprecision that a human might naturally make. This should not be jarring or make the text difficult to understand.
- **Reinforce E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness)**: Ensure the content strongly reflects experience. If the draft sounds too theoretical or generic, inject more personal-sounding observations, brief examples from a lived perspective, or rephrase statements to imply direct involvement or seasoned understanding of the topic '{{{blogTitle}}}'. The goal is to make it feel authentic and as if written by someone who has truly experienced the subject matter.

{{#if knowledgeBaseFileContent}}
Remember to consult the Knowledge Base for the blog post:
{{{knowledgeBaseFileContent}}}
{{/if}}

{{#if brandGuidelinesFileContent}}
Remember to adhere to the Brand Guidelines for the blog post:
{{{brandGuidelinesFileContent}}}
{{/if}}

{{#if referenceBlogHtml1}}
Reference Blog 1 HTML (for structural inspiration, if helpful for revision context - DO NOT COPY TEXT):
<details>
  <summary>View Reference Blog 1 HTML</summary>
  <pre>{{{referenceBlogHtml1}}}</pre>
</details>
{{/if}}
{{#if referenceBlogHtml2}}
Reference Blog 2 HTML (for structural inspiration, if helpful for revision context - DO NOT COPY TEXT):
<details>
  <summary>View Reference Blog 2 HTML</summary>
  <pre>{{{referenceBlogHtml2}}}</pre>
</details>
{{/if}}
{{#if referenceBlogHtml3}}
Reference Blog 3 HTML (for structural inspiration, if helpful for revision context - DO NOT COPY TEXT):
<details>
  <summary>View Reference Blog 3 HTML</summary>
  <pre>{{{referenceBlogHtml3}}}</pre>
</details>
{{/if}}

Formatting for the 'blogPost' field (HTML):
**IMPORTANT: The revised blog post content must be pure HTML.**
- Use <h1> for "{{blogTitle}}", then <h2>, <h3>, and <h4> for headings.
- Use <p> for paragraphs.
- Use <ul> with <li> for bullet points.
- Use <ol> with <li> for numbered lists.
- Use <strong>text</strong> for important text (preferred for bolding) or <b>text</b> for stylistically offset bold text. Do NOT use markdown like **text**.
- Do NOT use markdown for the blog post.
`,
  config: {
    temperature: 0.7,
  },
});


const regenerateBlogPostFlow = ai.defineFlow(
  {
    name: 'regenerateBlogPostFlow',
    inputSchema: RegenerateBlogPostInputSchema,
    outputSchema: RegenerateBlogPostOutputSchema,
  },
  async (input) => {
    try {
      const referenceFetchResults: FetchUrlContentOutput[] = [];
      const fetchedHtmlContents: Record<string, string | undefined> = {};

      const urlsToFetch = [input.referenceUrl1, input.referenceUrl2, input.referenceUrl3].filter(Boolean) as string[];

      for (const url of urlsToFetch) {
        try {
          const result = await fetchUrlContentTool({ url });
          referenceFetchResults.push(result);
          if (result.htmlContent && !result.error) {
            if (url === input.referenceUrl1) fetchedHtmlContents.referenceBlogHtml1 = result.htmlContent.substring(0, 20000);
            if (url === input.referenceUrl2) fetchedHtmlContents.referenceBlogHtml2 = result.htmlContent.substring(0, 20000);
            if (url === input.referenceUrl3) fetchedHtmlContents.referenceBlogHtml3 = result.htmlContent.substring(0, 20000);
          }
        } catch (e: any) {
          console.error(`[regenerateBlogPostFlow] Fetch tool execution failed for ${url}:`, e);
          referenceFetchResults.push({ url, error: `Tool execution failed: ${e.message}` });
        }
      }

      const initialRegenerateInput: InitialRegeneratePromptInput = {
        ...input,
        ...fetchedHtmlContents,
      };

      const initialDraftResponse = await initialRegeneratePrompt(initialRegenerateInput);
      if (!initialDraftResponse || !initialDraftResponse.output || 
          !initialDraftResponse.output.blogPost || 
          !initialDraftResponse.output.metaTitle || 
          !initialDraftResponse.output.metaDescription) {
        console.error('[regenerateBlogPostFlow] Initial draft generation failed or returned invalid structure.');
        throw new Error('AI model failed to generate the initial blog post draft with meta tags.');
      }
      const initialOutput = initialDraftResponse.output;

      const revisionInput: ReviseRegeneratedPostInput = {
        ...input,
        ...fetchedHtmlContents,
        blogPostToRevise: initialOutput.blogPost,
      };
      const revisedResponse = await revisionRegeneratePrompt(revisionInput);
      
      if (!revisedResponse || !revisedResponse.output || 
          !revisedResponse.output.blogPost || 
          !revisedResponse.output.metaTitle || 
          !revisedResponse.output.metaDescription) {
        console.error('[regenerateBlogPostFlow] Revision step failed or returned invalid structure.');
        throw new Error('AI model failed to revise the blog post with meta tags.');
      }

      return { ...revisedResponse.output, referenceFetchResults };
    } catch (error: any) {
      console.error('Error in regenerateBlogPostFlow:', error);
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
      throw new Error(`[regenerateBlogPostFlow] Failed to regenerate blog post. Detail: ${detailMessage}`);
    }
  }
);
