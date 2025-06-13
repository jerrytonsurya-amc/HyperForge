
'use server';
/**
 * @fileOverview An AI text humanization agent.
 *
 * - advancedHumanizeText - A function that handles the text humanization process.
 * - AdvancedHumanizeTextInput - The input type for the advancedHumanizeText function.
 * - AdvancedHumanizeTextOutput - The return type for the advancedHumanizeText function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'genkit';

const AdvancedHumanizeTextInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content to humanize.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
  primaryKeyword: z.string().optional().describe('The primary keyword for SEO, to maintain if possible.'),
  secondaryKeyword: z.string().optional().describe('The secondary keyword for SEO, to maintain if possible.'),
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
    .optional()
    .describe('The desired tone of the humanized text. If not provided, will try to match existing or use a general engaging tone.'),
  targetWordCount: z.number().optional().describe('The approximate target word count for the humanized text. If not provided, will aim for similar length.'),
});
export type AdvancedHumanizeTextInput = z.infer<typeof AdvancedHumanizeTextInputSchema>;

const AdvancedHumanizeTextOutputSchema = z.object({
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
  // No explicit model here, will use default from genkit.ts
  config: { temperature: 0.6 },
  prompt: `You are an expert in text humanization. Review the provided HTML content and refine it to sound more natural, engaging, and less like AI-generated text. Preserve the core meaning and information.

HTML Content to Humanize:
{{{htmlContent}}}

Context (if provided):
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if tone}}Desired Tone: {{{tone}}}{{/if}}
{{#if targetWordCount}}Target Word Count: Approximately {{{targetWordCount}}} words{{/if}}

Rewrite the HTML content to be more human-like. Vary sentence structure, use more common vocabulary where appropriate, and inject a natural flow. Ensure all HTML structure (headings, paragraphs, lists) is preserved.
Return only the humanized HTML content in the 'humanizedHtmlContent' field.
`,
});

const advancedHumanizeTextFlow = ai.defineFlow(
  {
    name: 'advancedHumanizeTextFlow',
    inputSchema: AdvancedHumanizeTextInputSchema,
    outputSchema: AdvancedHumanizeTextOutputSchema,
    // No explicit model here, will use default from genkit.ts
  },
  async (input: AdvancedHumanizeTextInput) => {
    try {
      const response = await advancedHumanizeTextPrompt(input);
      if (!response || !response.output) {
        console.error('advancedHumanizeTextFlow: LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output for text humanization.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in advancedHumanizeTextFlow:', error);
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
      throw new Error(`[advancedHumanizeTextFlow] Failed to humanize text. Detail: ${detailMessage}`);
    }
  }
);
