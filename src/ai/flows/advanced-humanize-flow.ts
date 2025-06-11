
'use server';
/**
 * @fileOverview An AI text humanization agent.
 *
 * - advancedHumanizeText - A function that handles the text humanization process.
 * - AdvancedHumanizeTextInput - The input type for the advancedHumanizeText function.
 * - AdvancedHumanizeTextOutput - The return type for the advancedHumanizeText function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

export const AdvancedHumanizeTextInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content to humanize.'),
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
    .describe('The desired tone of the humanized text.'),
  targetWordCount: z.number().describe('The target word count for the humanized text.'),
});
export type AdvancedHumanizeTextInput = z.infer<typeof AdvancedHumanizeTextInputSchema>;

export const AdvancedHumanizeTextOutputSchema = z.object({
  humanizedHtmlContent: z.string().describe('The humanized HTML content.'),
});
export type AdvancedHumanizeTextOutput = z.infer<typeof AdvancedHumanizeTextOutputSchema>;

export async function advancedHumanizeText(
  input: AdvancedHumanizeTextInput
): Promise<AdvancedHumanizeTextOutput> {
  return advancedHumanizeTextFlow(input);
}

const advancedHumanizeTextPrompt = ai.definePrompt({
  name: 'advancedHumanizeTextPrompt',
  input: {schema: AdvancedHumanizeTextInputSchema},
  output: {schema: AdvancedHumanizeTextOutputSchema},
  prompt: `You are an expert in text humanization. Review the provided HTML content and refine it to sound more natural, engaging, and less like AI-generated text, while adhering to the specified tone, keywords, and target word count.

HTML Content:
{{{htmlContent}}}

Blog Title: {{{blogTitle}}}
Primary Keyword: {{{primaryKeyword}}}
Secondary Keyword: {{{secondaryKeyword}}}
Tone: {{{tone}}}
Target Word Count: {{{targetWordCount}}}

Return the humanized HTML content.
`,
});

const advancedHumanizeTextFlow = ai.defineFlow(
  {
    name: 'advancedHumanizeTextFlow',
    inputSchema: AdvancedHumanizeTextInputSchema,
    outputSchema: AdvancedHumanizeTextOutputSchema,
  },
  async input => {
    // Placeholder implementation: For now, just return the original content.
    // In a real scenario, you would call the prompt:
    // const {output} = await advancedHumanizeTextPrompt(input);
    // return output!;
    
    // For now, to ensure the app runs:
    return { humanizedHtmlContent: input.htmlContent };
  }
);
