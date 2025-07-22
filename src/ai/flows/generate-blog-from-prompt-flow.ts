
'use server';
/**
 * @fileOverview Generates a blog post from a single user prompt.
 *
 * - generateBlogFromPrompt - A function that generates a blog post.
 * - GenerateBlogFromPromptInput - The input type for the function.
 * - GenerateBlogFromPromptOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const GenerateBlogFromPromptInputSchema = z.object({
  prompt: z.string().describe('A detailed prompt from the user describing the blog post to be generated.'),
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
    temperature: 0.7,
  },
  prompt: `You are an expert blog writer and SEO specialist. Your task is to analyze the following user prompt and generate a comprehensive, high-quality blog post based on it. You must strictly apply advanced humanization techniques and follow all grammar and style rules.

  **User Prompt:**
  """
  {{{prompt}}}
  """

  ## I. Execution Plan (Mandatory Steps):
  1.  **Deconstruct Prompt:** Analyze the user's prompt to extract the core topic, intended audience, desired tone, key entities or keywords, and any specific structural requests (e.g., "include a section on...").
  2.  **Determine Title:** Create a compelling, SEO-friendly blog title that accurately reflects the core topic of the prompt.
  3.  **Outline Structure:** Create a logical structure for the blog post with descriptive H2 and H3 headings. Ensure comprehensive coverage of the topic based on the prompt.
  4.  **Generate Content:** Write the blog post following the structure. Ensure the content is helpful, detailed, and accurate. The tone should be engaging and professional unless the prompt specifies otherwise.
  5.  **Generate Meta Tags:** Create an SEO-optimized meta title (50-60 characters) and a meta description (150-160 characters).
  6.  **Apply All Rules:** Strictly adhere to all "Grammar and Style Rules" and "Human Writing Guidelines" listed below throughout the entire process.

  ## II. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)
  - **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (₹ or INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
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
  - **Forbidden Transitions:** accordingly, additionally, moreover, nevertheless, thus. **Sentences starting with "Furthermore" MUST BE ELIMINATED entirely.**
  - **Forbidden Paragraph Starters:** "In today’s world,", "As technology evolves,", "In this article,".
  - **Generic Fillers to Avoid:** "In conclusion...", "It is important to note that...".

  ## IV. Core Writing Style (MANDATORY)
  - **Maximize Perplexity and Burstiness:** You MUST write with maximum perplexity and burstiness to avoid sounding like AI.
    - **Perplexity:** Use a rich vocabulary and avoid predictable, common sentence structures. Your writing should be nuanced and not easily anticipated.
    - **Burstiness:** Vary sentence length dramatically. Combine short, punchy sentences with longer, more complex and descriptive ones to create a natural, engaging rhythm.

  ## V. Technical Requirements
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
      const response = await generateBlogPostPrompt(promptInput); 
      if (!response || !response.output) {
        console.error('[generateBlogFromPromptFlow] LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output. Please try regenerating or check server logs.');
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
