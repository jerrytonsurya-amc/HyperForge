// RefineLandingPageHtml.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow for refining a landing page HTML
 * based on a user-provided prompt.
 *
 * refineLandingPageHtml - An async function that refines the landing page HTML.
 * RefineLandingPageHtmlInput - The input type for the refineLandingPageHtml function.
 * RefineLandingPageHtmlOutput - The output type for the refineLandingPageHtml function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const RefineLandingPageHtmlInputSchema = z.object({
  currentHtml: z
    .string()
    .describe('The current HTML of the landing page to be refined.'),
  refinementPrompt: z
    .string()
    .describe('A prompt describing the desired refinements to the landing page HTML.'),
});
export type RefineLandingPageHtmlInput = z.infer<
  typeof RefineLandingPageHtmlInputSchema
>;

const RefineLandingPageHtmlOutputSchema = z.object({
  refinedHtml: z
    .string()
    .describe('The refined HTML of the landing page, based on the refinement prompt.'),
});
export type RefineLandingPageHtmlOutput = z.infer<
  typeof RefineLandingPageHtmlOutputSchema
>;

export async function refineLandingPageHtml(
  input: RefineLandingPageHtmlInput
): Promise<RefineLandingPageHtmlOutput> {
  return refineLandingPageHtmlFlow(input);
}

const refineLandingPageHtmlPrompt = ai.definePrompt({
  name: 'refineLandingPageHtmlPrompt',
  input: {schema: RefineLandingPageHtmlInputSchema},
  output: {schema: RefineLandingPageHtmlOutputSchema},
  prompt: `You are an expert web developer who refines HTML landing pages based on user prompts.

  The current HTML of the landing page is:
  \`\`\`html
  {{{currentHtml}}}
  \`\`\`

  The user's refinement prompt is:
  \`\`\`
  {{{refinementPrompt}}}
  \`\`\`

  Based on the refinement prompt, please refine the HTML of the landing page. Ensure that the refined HTML is valid and well-formed.
  Return the complete, refined HTML, including the doctype, html, head, and body tags.
  Do not make any structural changes that would remove content from the page.
  When adding new content, use https://placehold.co for images.
  Follow web development best practices.
  Pay special attention to CSS classes to ensure the landing page uses industry standard styling and layout.
  The <img> tags from the original HTML must be present in the final HTML.
  Ensure the refined HTML includes the original <img> tags.

  Refined HTML:
  `,
});

const refineLandingPageHtmlFlow = ai.defineFlow(
  {
    name: 'refineLandingPageHtmlFlow',
    inputSchema: RefineLandingPageHtmlInputSchema,
    outputSchema: RefineLandingPageHtmlOutputSchema,
  },
  async input => {
    const {output} = await refineLandingPageHtmlPrompt(input);
    return output!;
  }
);
