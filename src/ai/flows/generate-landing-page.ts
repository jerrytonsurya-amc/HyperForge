// src/ai/flows/generate-landing-page.ts
'use server';

/**
 * @fileOverview Generates a complete landing page HTML based on a user's provided HTML
 *
 * - generateLandingPage - A function that generates landing pages.
 * - RefineLandingPageHtmlInput - The input type for the generateLandingPage function.
 * - RefineLandingPageHtmlOutput - The return type for the generateLandingPage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateLandingPageInputSchema = z.object({
  userHtmlContent: z
    .string()
    .describe('The user provided HTML content to use as a base for the landing page.'),
  referenceLandingPageUrl: z
    .string()
    .optional()
    .describe(
      'Optional URL of a reference landing page for style/structure inspiration.  The content will be fetched using fetchUrlContentTool.'
    ),
});

export type GenerateLandingPageInput = z.infer<typeof GenerateLandingPageInputSchema>;

const GenerateLandingPageOutputSchema = z.object({
  generatedHtml: z
    .string()
    .describe('The complete generated HTML for the landing page (including <!DOCTYPE html>, <html>, <head>, <body>).'),
});

export type GenerateLandingPageOutput = z.infer<typeof GenerateLandingPageOutputSchema>;

export async function generateLandingPage(input: GenerateLandingPageInput): Promise<GenerateLandingPageOutput> {
  return generateLandingPageFlow(input);
}

const generateLandingPagePrompt = ai.definePrompt({
  name: 'generateLandingPagePrompt',
  input: {schema: GenerateLandingPageInputSchema},
  output: {schema: GenerateLandingPageOutputSchema},
  prompt: `You are an expert landing page creator.

You will generate a complete HTML landing page based on the user provided HTML content.
Ensure the generated HTML includes <!DOCTYPE html>, <html>, <head>, and <body> tags.
All original <img> tags from user content must be present. New conceptual images should use https://placehold.co placeholders with data-ai-hint attributes to describe the image.

User HTML Content:
{{{userHtmlContent}}}

{{~#if referenceLandingPageUrl}}
Reference Landing Page Content (for style/structure inspiration):
{{{{fetchUrlContentTool url=referenceLandingPageUrl}}}}
{{~/if}}
`,
});

const generateLandingPageFlow = ai.defineFlow(
  {
    name: 'generateLandingPageFlow',
    inputSchema: GenerateLandingPageInputSchema,
    outputSchema: GenerateLandingPageOutputSchema,
  },
  async input => {
    const {output} = await generateLandingPagePrompt(input);
    return output!;
  }
);
