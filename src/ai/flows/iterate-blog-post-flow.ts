
'use server';
/**
 * @fileOverview An AI agent for iterating on a blog post based on a user's prompt.
 *
 * - iterateBlogPost - A function that handles iterating on content.
 * - IterateBlogPostInput - The input type for the iterateBlogPost function.
 * - IterateBlogPostOutput - The return type for the iterateBlogPost function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'zod';

const IterateBlogPostInputSchema = z.object({
  htmlContent: z.string().describe('The current HTML content of the blog post to iterate on.'),
  iterationPrompt: z.string().describe('The user\'s instruction for how to change the content (e.g., "Make it more formal", "Add a section about pricing").'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
});
export type IterateBlogPostInput = z.infer<typeof IterateBlogPostInputSchema>;

const IterateBlogPostOutputSchema = z.object({
  iteratedHtmlContent: z.string().describe('The new, iterated HTML content.'),
});
export type IterateBlogPostOutput = z.infer<typeof IterateBlogPostOutputSchema>;

export async function iterateBlogPost(
  input: IterateBlogPostInput
): Promise<IterateBlogPostOutput> {
  return iterateBlogPostFlow(input);
}

const iterateBlogPostPrompt = ai.definePrompt({
  name: 'iterateBlogPostPrompt',
  input: {schema: IterateBlogPostInputSchema},
  output: {schema: IterateBlogPostOutputSchema},
  config: { temperature: 0.7 },
  prompt: `You are an expert content editor. A user has provided an existing blog post and a specific instruction to iterate on it. Your task is to apply the user's instruction to the content while preserving the core message and the HTML structure (headings, paragraphs, lists, etc.).

**MANDATORY GRAMMAR AND STYLE RULES (NO EXCEPTIONS):**
- **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (₹ or INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
- **Language:** All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.
- **No Oxford Commas:** YOU MUST NOT place a comma before the final "and" or "or" in a list. For example, write "red, white and blue". DO NOT write "red, white, and blue". This is a strict rule.
- **No Hyphens:** Avoid using hyphens. Write compound modifiers as separate words.
- **No Contractions:** Always use the full form of words (e.g., "you are" instead of "you're").
- **Forbidden Words:** Do not use the word "However". Find a better transition.

Context (if provided):
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}

User's Instruction:
"{{{iterationPrompt}}}"

Current Blog HTML Content:
<content_to_iterate>
{{{htmlContent}}}
</content_to_iterate>

Rewrite the content according to the user's instruction and all grammar/style rules. Ensure the output is valid HTML.
`,
});

const iterateBlogPostFlow = ai.defineFlow(
  {
    name: 'iterateBlogPostFlow',
    inputSchema: IterateBlogPostInputSchema,
    outputSchema: IterateBlogPostOutputSchema,
  },
  async (input: IterateBlogPostInput) => {
    try {
      const response = await iterateBlogPostPrompt(input);
      if (!response || !response.output) {
        console.error('iterateBlogPostFlow: LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output for blog iteration.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in iterateBlogPostFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      throw new Error(`[iterateBlogPostFlow] Failed to iterate on content. Detail: ${detailMessage}`);
    }
  }
);
