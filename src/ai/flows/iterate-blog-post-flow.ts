
'use server';
/**
 * @fileOverview An AI agent for iterating on a blog post based on a user's prompt.
 *
 * - iterateBlogPost - A function that handles iterating on content.
 * - IterateBlogPostInput - The input type for the iterateBlogPost function.
 * - IterateBlogPostOutput - The return type for the iterateBlogPost function.
 */

import { ai, ensureGeminiConfigured } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import {z}from 'genkit';

const IterateBlogPostInputSchema = z.object({
  htmlContent: z.string().describe('The current HTML content of the blog post to iterate on.'),
  iterationPrompt: z.string().describe('The user\'s instruction for how to change the content (e.g., "Make it more formal", "Add a section about pricing").'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
});
export type IterateBlogPostInput = z.infer<typeof IterateBlogPostInputSchema>;

const IterateBlogPostOutputSchema = z.object({
  iteratedHtmlContent: z.string().describe('The new, iterated HTML content.'),
  changeSummary: z.string().optional().describe('A one or two sentence summary of exactly what was changed to satisfy the instruction.'),
});
export type IterateBlogPostOutput = z.infer<typeof IterateBlogPostOutputSchema>;

export async function iterateBlogPost(
  input: IterateBlogPostInput
): Promise<IterateBlogPostOutput> {
  ensureGeminiConfigured();
  return iterateBlogPostFlow(input);
}

const iterateBlogPostPrompt = ai.definePrompt({
  name: 'iterateBlogPostPrompt',
  input: {schema: IterateBlogPostInputSchema},
  output: {schema: IterateBlogPostOutputSchema},
  config: { temperature: 0.35, maxOutputTokens: 8192 },
  prompt: `You are an expert content editor. A user has given you an existing blog post and one specific instruction. Your only job is to carry out that instruction on the content and return the full updated article.

## THE INSTRUCTION (HIGHEST PRIORITY — THIS OVERRIDES EVERYTHING ELSE)
"{{{iterationPrompt}}}"

## HOW TO APPLY IT (MANDATORY)
1.  **Do exactly what was asked.** Execute the instruction literally and completely. If it names a specific section, paragraph, heading, word or phrase, act on that exact target. If it asks for an addition, add it. If it asks for a removal, remove it. If it asks for a shortening, genuinely cut length. If it asks for a tone change, change the tone throughout.
2.  **Change nothing else.** Every part of the article the instruction does not touch MUST be returned exactly as it was, word for word. Do NOT rewrite, reorder, re-polish or "improve" untouched sections. Do NOT drop existing sections, lists, data or the FAQ.
3.  **Never ignore the instruction.** Returning the article unchanged is a failure. The requested change MUST be visible in your output.
4.  **Interpret sensibly.** If the instruction is broad (for example "make it more professional"), apply it across the whole article. If it is narrow (for example "add a pricing table after the intro"), apply it only where specified.
5.  **Return the whole article.** Output the complete HTML for the full post, not just the changed fragment.
6.  **Preserve HTML validity.** Keep the same tag vocabulary already in use (h1-h6, p, ul, ol, li, strong, em, a, table and so on). Keep the H1 title unless the instruction says to change it. Do not add Markdown, CSS or new wrapper elements.
7.  **Self check before returning.** Re-read the instruction and confirm the change is actually present in your output. Then summarise what you changed in 'changeSummary'.

## STYLE RULES (apply to text you write or rewrite; do not use these as a reason to rewrite untouched text)
-   **Currency and Cultural Context:** Monetary values MUST be in Indian Rupees (₹ or INR), with examples relevant to an Indian audience.
-   **Language:** British English (en-GB) spelling, grammar and vocabulary (e.g. 'colour', 'organise').
-   **No Oxford Commas:** Do not place a comma before the final "and" or "or" in a list. Write "red, white and blue".
-   **No Hyphens:** Write compound modifiers as separate words.
-   **Forbidden Word:** Do not use "However". Choose a different transition.
-   **Conflict rule:** If a style rule conflicts with the user's instruction, the user's instruction wins.

{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}

Current Blog HTML Content:
<content_to_iterate>
{{{htmlContent}}}
</content_to_iterate>

Return the complete updated HTML in 'iteratedHtmlContent' and a short description of the edit you made in 'changeSummary'.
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
      const response = await runWithAiRetry('iterateBlogPostFlow', ({ model }) =>
        iterateBlogPostPrompt(input, { model })
      );
      if (!response?.output?.iteratedHtmlContent?.trim()) {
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
