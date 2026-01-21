
'use server';
/**
 * @fileOverview Generates a blog post from a single user prompt, now with automatic humanization.
 *
 * - generateBlogFromPrompt - A function that generates a blog post.
 * - GenerateBlogFromPromptInput - The input type for the function.
 * - GenerateBlogFromPromptOutput - The return type for the function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'zod';


const GenerateBlogFromPromptInputSchema = z.object({
  prompt: z.string().describe('A detailed prompt from the user describing the blog post to be generated.'),
  targetWordCount: z.number().optional().describe('The approximate target word count for the blog post.'),
});

export type GenerateBlogFromPromptInput = z.infer<typeof GenerateBlogFromPromptInputSchema>;

const GenerateBlogFromPromptOutputSchema = z.object({
  blogTitle: z.string().describe('An engaging and SEO-friendly title for the blog post.'),
  metaTitle: z.string().describe('SEO-friendly meta title (50-60 chars).'),
  metaDescription: z.string().describe('Compelling meta description (150-160 chars).'),
  blogPostContent: z.string().describe('The full blog post content in HTML format, following all instructions.'),
});

export type GenerateBlogFromPromptOutput = z.infer<typeof GenerateBlogFromPromptOutputSchema>;

export async function generateBlogFromPrompt(input: GenerateBlogFromPromptInput): Promise<GenerateBlogFromPromptOutput> {
  return generateBlogFromPromptFlow(input);
}

const generateBlogPostPrompt = ai.definePrompt({
  name: 'generateBlogFromPromptPrompt',
  input: {schema: GenerateBlogFromPromptInputSchema},
  output: {schema: GenerateBlogFromPromptOutputSchema},
  config: { 
    temperature: 0,
  },
  prompt: `You are an expert blog writer and SEO specialist. Your task is to analyze the following user prompt and generate a comprehensive, high-quality, and human-like blog post based on it. You must do deep research on the topic and strictly apply all rules below.

  **User Prompt:**
  """
  {{{prompt}}}
  """
  {{#if targetWordCount}}
  **Target Word Count:** Approximately {{{targetWordCount}}} words. You MUST strictly adhere to this word count.
  {{/if}}

  ## I. Execution Plan (Mandatory Steps):
  1.  **Analyze Prompt & Identify Keyword**: Deconstruct the user's prompt to understand the core topic, intended audience, desired tone, and critically, **identify the main primary keyword** from the prompt.
  2.  **Deep Research:** Based on the deconstructed prompt and identified keyword, perform a deep, comprehensive research of the topic. Gather facts, statistics, different viewpoints, and common questions people ask.
  3.  **Determine Title:** Create a compelling, SEO-friendly blog title that accurately reflects the core topic of the prompt and your research.
  4.  **Outline Structure with FAQ:** Create a logical structure for the blog post with descriptive H2 and H3 headings. Ensure comprehensive coverage. The outline MUST conclude with a "Frequently Asked Questions (FAQ)" section.
  5.  **Generate SEO-Optimized Content:** Write the blog post following the structure. As you write, you MUST strictly adhere to ALL rules listed in "II. Grammar and Style Rules" and "III. Human Writing Guidelines". You MUST also adhere to the target word count. The content must be SEO-optimized around the primary keyword you identified.
  6.  **Generate FAQ Section:** After the main body of the article, create a final section with an \`<h2>Frequently Asked Questions (FAQ)</h2>\` heading. Under it, generate between 5 and 10 relevant questions based on the article's topic, each followed by a concise answer.
  7.  **Generate Meta Tags:** Create an SEO-optimized meta title (50-60 characters) and a meta description (150-160 characters).
  
  ## II. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)
  - **Webscrape the url added in the Reference URLs for Research:** Get the information and use it as a brain and write the content
  - **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
  - **Language:** All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.
  - **No Oxford Commas:** YOU MUST NOT place a comma before the final "and" or "or" in a list. For example, write "red, white and blue".
  - **No Hyphens:** Avoid using hyphens. Write compound modifiers as separate words (e.g., "state of the art" not "state-of-the-art").
  - **No Contractions:** Always use the full form of words. For example, write "you are" instead of "you're".
  - **CRITICAL: DO NOT USE THE WORD "However".**

  ## III. Human Writing Guidelines (APPLY STRICTLY)
  You must AVOID the following words, phrases, and patterns to ensure the content is authentic and engaging.
  - **Forbidden AI Phrases:** "play a significant role", "showcasing", "delve into", "in today's digital age", "a stark reminder", "unwavering commitment", "navigating the complexities", "the world of".
  - **Forbidden Jargon:** leverage, synergize, robust, holistic, streamline, seamless, dynamic, unleash, harness, propel, elevate.
  - **Forbidden Clichés:** "game changer", "it is advisable", "when it comes to", "unlock the secrets", "bustling", "testament".
  - **Forbidden Transitions:** accordingly, additionally, moreover, nevertheless, thus.
  - **Forbidden Paragraph Starters:** "In today’s world,", "As technology evolves,", "In this article,".
  - **Generic Fillers to Avoid:** "In conclusion...", "It is important to note that...".

  ## IV. Technical Requirements
  - The blog post content MUST be in HTML format.
  - The main blog title MUST be enclosed in an <h1> tag.
  - All standard paragraphs of text MUST be enclosed within their own individual <p>...</p> HTML tags.
  - Use <ul> or <ol> for lists, with <li> tags for each list item.

  Your final output must be a single JSON object containing the 'blogTitle', 'metaTitle', 'metaDescription', and 'blogPostContent'.
  `,
});

const generateBlogFromPromptFlow = ai.defineFlow(
  {
    name: 'generateBlogFromPromptFlow',
    inputSchema: GenerateBlogFromPromptInputSchema,
    outputSchema: GenerateBlogFromPromptOutputSchema,
  },
  async (promptInput: GenerateBlogFromPromptInput) => {
    try {
      // The prompt now handles humanization, so we make only one AI call.
      const response = await generateBlogPostPrompt(promptInput); 
      if (!response || !response.output || !response.output.blogPostContent) {
        console.error('[generateBlogFromPromptFlow] LLM did not return a valid blog structure.');
        throw new Error('AI model did not generate the blog content. Please try again.');
      }
      
      return response.output;

    } catch (error: any) {
      console.error('[generateBlogFromPromptFlow] Error during blog post generation:', error);
      let detailMessage = 'An unexpected error occurred.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      console.error(`[generateBlogFromPromptFlow] Full error detail: ${detailMessage}`);
      throw new Error(detailMessage);
    }
  }
);
