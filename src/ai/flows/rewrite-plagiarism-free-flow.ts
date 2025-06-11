
'use server';
/**
 * @fileOverview An AI agent for rewriting HTML content to be plagiarism-free.
 *
 * - rewritePlagiarismFree - A function that handles rewriting content.
 * - RewritePlagiarismFreeInput - The input type for the rewritePlagiarismFree function.
 * - RewritePlagiarismFreeOutput - The return type for the rewritePlagiarismFree function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

export const RewritePlagiarismFreeInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content to rewrite to be plagiarism-free.'),
  blogTitle: z.string().describe('The title of the blog post, for context.'),
  primaryKeyword: z.string().describe('The primary keyword, for context and to ensure it remains.'),
  secondaryKeyword: z.string().describe('The secondary keyword, for context.'),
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
    .describe('The desired tone of the rewritten text.'),
  targetWordCount: z.number().describe('The target word count for the rewritten text.'),
});
export type RewritePlagiarismFreeInput = z.infer<typeof RewritePlagiarismFreeInputSchema>;

export const RewritePlagiarismFreeOutputSchema = z.object({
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
  prompt: `You are an expert content editor specializing in rewriting text to ensure it is original and plagiarism-free, while maintaining the core message, tone, and SEO keywords.

Review the provided HTML content and rewrite it. The goal is to produce content that passes plagiarism checks.

Original HTML Content:
{{{htmlContent}}}

Contextual Information:
Blog Title: {{{blogTitle}}}
Primary Keyword: {{{primaryKeyword}}}
Secondary Keyword: {{{secondaryKeyword}}}
Desired Tone: {{{tone}}}
Target Word Count: {{{targetWordCount}}}

Return the rewritten HTML content. Ensure all HTML structure is preserved.
`,
});

const rewritePlagiarismFreeFlow = ai.defineFlow(
  {
    name: 'rewritePlagiarismFreeFlow',
    inputSchema: RewritePlagiarismFreeInputSchema,
    outputSchema: RewritePlagiarismFreeOutputSchema,
  },
  async input => {
    // Placeholder implementation: For now, just return the original content.
    // In a real scenario, you would call the prompt:
    // const {output} = await rewritePlagiarismFreePrompt(input);
    // return output!;
    
    // For now, to ensure the app runs:
    return { rewrittenHtmlContent: `<!-- Rewritten placeholder for: ${input.blogTitle} --> ${input.htmlContent}` };
  }
);
