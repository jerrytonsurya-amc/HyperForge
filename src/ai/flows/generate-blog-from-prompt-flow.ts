
'use server';
/**
 * @fileOverview Generates a blog post from a single user prompt, now with automatic humanization.
 *
 * - generateBlogFromPrompt - A function that generates a blog post.
 * - GenerateBlogFromPromptInput - The input type for the function.
 * - GenerateBlogFromPromptOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';
import { advancedHumanizeText, type AdvancedHumanizeTextInput } from './advanced-humanize-flow';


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
  prompt: `You are an expert blog writer and SEO specialist. Your task is to analyze the following user prompt and generate a comprehensive, high-quality blog post based on it. You must do a deep research on the topic before writing the content.

  **User Prompt:**
  """
  {{{prompt}}}
  """

  ## I. Execution Plan (Mandatory Steps):
  1.  **Deconstruct Prompt:** Analyze the user's prompt to extract the core topic, intended audience, desired tone, key entities or keywords, and any specific structural requests (e.g., "include a section on...").
  2.  **Deep Research:** Based on the deconstructed prompt, perform a deep, comprehensive research of the topic. Gather facts, statistics, different viewpoints, and common questions people ask.
  3.  **Determine Title:** Create a compelling, SEO-friendly blog title that accurately reflects the core topic of the prompt and your research.
  4.  **Outline Structure:** Create a logical structure for the blog post with descriptive H2 and H3 headings. Ensure comprehensive coverage of the topic based on your research.
  5.  **Generate Content:** Write the blog post following the structure. Ensure the content is helpful, detailed, and accurate. The tone should be engaging and professional unless the prompt specifies otherwise.
  6.  **Generate Meta Tags:** Create an SEO-optimized meta title (50-60 characters) and a meta description (150-160 characters).
  
  ## II. Technical Requirements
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
      const initialResponse = await generateBlogPostPrompt(promptInput); 
      if (!initialResponse || !initialResponse.output || !initialResponse.output.blogPostContent) {
        console.error('[generateBlogFromPromptFlow] LLM did not return a valid initial blog structure.');
        throw new Error('AI model did not generate the initial blog content. Please try again.');
      }

      // Automatically humanize the generated content
      const humanizeInput: AdvancedHumanizeTextInput = {
        htmlContent: initialResponse.output.blogPostContent,
        blogTitle: initialResponse.output.blogTitle,
      };

      const humanizationResult = await advancedHumanizeText(humanizeInput);
      if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
        console.warn('[generateBlogFromPromptFlow] Auto-humanization failed. Returning original content. Error:', humanizationResult.error);
        // Return original content if humanization fails
        return initialResponse.output;
      }
      
      // Return the humanized content along with other generated data
      return {
        ...initialResponse.output,
        blogPostContent: humanizationResult.humanizedHtmlContent,
      };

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
