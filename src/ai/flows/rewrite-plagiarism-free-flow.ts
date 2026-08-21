
'use server';
/**
 * @fileOverview An AI agent for rewriting HTML content to be plagiarism-free.
 *
 * - rewritePlagiarismFree - A function that handles rewriting content.
 * - RewritePlagiarismFreeInput - The input type for the rewritePlagiarismFree function.
 * - RewritePlagiarismFreeOutput - The return type for the rewritePlagiarismFree function.
 */

import {ai}from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import {z}from 'genkit';

const RewritePlagiarismFreeInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content to rewrite to be plagiarism-free.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
  primaryKeyword: z.string().optional().describe('The primary keyword, to maintain if possible.'),
  secondaryKeyword: z.string().optional().describe('The secondary keyword, to integrate naturally.'),
  tone: z
    .enum([
      'Professional',
      'Conversational',
      'Informative',
      'Casual',
      'Formal',
      'Humorous',
      'Persuasive',
      'Technical',
      'Academic',
      'Empathetic',
      'Storytelling',
    ])
    .optional()
    .describe('The desired tone of the rewritten text. If not provided, will try to match existing or use a neutral tone.'),
  targetWordCount: z.number().optional().describe('The approximate target word count for the rewritten text. If not provided, will aim for similar length.'),
});
export type RewritePlagiarismFreeInput = z.infer<typeof RewritePlagiarismFreeInputSchema>;

const RewritePlagiarismFreeOutputSchema = z.object({
  rewrittenHtmlContent: z.string().describe('The rewritten HTML content, designed to be plagiarism-free.'),
});
export type RewritePlagiarismFreeOutput = z.infer<typeof RewritePlagiarismFreeOutputSchema>;

export async function rewritePlagiarismFree(
  input: RewritePlagiarismFreeInput
): Promise<RewritePlagiarismFreeOutput> {
  return rewritePlagiarismFreeFlow(input);
}

const rewritePlagiarismFreePrompt = ai.definePrompt({
  name: 'rewritePlagiarismFreePrompt',
  input: {schema: RewritePlagiarismFreeInputSchema},
  output: {schema: RewritePlagiarismFreeOutputSchema},
  // No explicit model here, will use default from genkit.ts
  config: { temperature: 0.7 },
  prompt: `You are an expert content editor specializing in rewriting text to ensure it is original and plagiarism-free, while maintaining the core message, tone, and SEO keywords.

**MANDATORY GRAMMAR AND STYLE RULES (NO EXCEPTIONS):**
- **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (₹ or INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
- **Language:** All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.
- **No Oxford Commas:** YOU MUST NOT place a comma before the final "and" or "or" in a list. For example, write "red, white and blue". DO NOT write "red, white, and blue". This is a strict rule.
- **No Hyphens:** Avoid using hyphens. Write compound modifiers as separate words.
- **No Contractions:** Always use the full form of words (e.g., "you are" instead of "you're").
- **Forbidden Words:** Do not use the word "However". Find a better transition.

Original HTML Content to Rewrite:
{{{htmlContent}}}

Contextual Information (if provided):
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}} (ensure this remains prominent and natural){{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}} (integrate naturally){{/if}}
{{#if tone}}Desired Tone: {{{tone}}}{{/if}}
{{#if targetWordCount}}Target Word Count: Approximately {{{targetWordCount}}} words{{/if}}

Instructions:
- Rewrite the provided HTML content thoroughly to make it unique and pass plagiarism checks.
- Preserve all essential information and the overall meaning of the original text.
- Maintain the original HTML structure (headings, paragraphs, lists, etc.).
- If keywords are provided, ensure they are naturally integrated into the rewritten content.
- If a tone is specified, adapt the rewritten content to that tone. Otherwise, maintain the original tone or use a clear, professional tone.
- If a target word count is specified, try to meet it. Otherwise, aim for a similar length to the original.
- Strictly adhere to all grammar and style rules.

Return only the rewritten HTML content in the 'rewrittenHtmlContent' field.
`,
});

const rewritePlagiarismFreeFlow = ai.defineFlow(
  {
    name: 'rewritePlagiarismFreeFlow',
    inputSchema: RewritePlagiarismFreeInputSchema,
    outputSchema: RewritePlagiarismFreeOutputSchema,
    // No explicit model here, will use default from genkit.ts
  },
  async (input: RewritePlagiarismFreeInput) => {
    try {
      const response = await runWithAiRetry('rewritePlagiarismFreeFlow', ({ model }) =>
        rewritePlagiarismFreePrompt(input, { model })
      );
      if (!response || !response.output) {
        console.error('rewritePlagiarismFreeFlow: LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output for plagiarism-free rewrite.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in rewritePlagiarismFreeFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
         if ((error as any).cause) {
          detailMessage += ` | Cause: ${String((error as any).cause)}`;
        }
        if ((error as any).details) {
             detailMessage += ` | Details: ${String((error as any).details)}`;
        }
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      throw new Error(`[rewritePlagiarismFreeFlow] Failed to rewrite content. Detail: ${detailMessage}`);
    }
  }
);
