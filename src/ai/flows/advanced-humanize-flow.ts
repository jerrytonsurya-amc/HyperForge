
'use server';
/**
 * @fileOverview An AI text humanization agent that uses detailed feedback.
 *
 * - advancedHumanizeText - A function that handles the text humanization process.
 * - AdvancedHumanizeTextInput - The input type for the advancedHumanizeText function.
 * - AdvancedHumanizeTextOutput - The return type for the advancedHumanizeText function.
 */

import {ai}from '@/ai/genkit';
import {z}from 'genkit';

const AIAnalysisFeedbackSchema = z.object({
  perplexityIndicator: z.enum(['low', 'medium', 'high']).optional().describe("Assessment of text predictability."),
  perplexityJustification: z.string().optional().describe("Reasoning for the perplexity assessment."),
  burstinessIndicator: z.enum(['low', 'medium', 'high']).optional().describe("Assessment of sentence length and structure variation."),
  burstinessJustification: z.string().optional().describe("Reasoning for the burstiness assessment."),
  patternAnalysis: z.string().optional().describe("Notes on repetitive phrases, formality, structural tendencies, or other AI-like patterns observed."),
  identifiedPatterns: z.array(z.string()).optional().describe("Specific examples of repetitive or AI-like patterns found in the text, if any."),
  stylisticObservations: z.string().optional().describe("Other relevant stylistic observations."),
}).optional().describe('Feedback from a previous AI content analysis to guide humanization.');
export type AIAnalysisFeedback = z.infer<typeof AIAnalysisFeedbackSchema>;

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
  aiAnalysisFeedback: AIAnalysisFeedbackSchema,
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
  config: { temperature: 0.65 }, // Slightly increased temperature for more creative humanization
  prompt: `You are an expert in text humanization. Review the provided HTML content and refine it to sound more natural, engaging, and less like AI-generated text. Preserve the core meaning and information.

HTML Content to Humanize:
<content_to_humanize>
{{{htmlContent}}}
</content_to_humanize>

Context (if provided):
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if tone}}Desired Tone: {{{tone}}}{{/if}}
{{#if targetWordCount}}Target Word Count: Approximately {{{targetWordCount}}} words{{/if}}

{{#if aiAnalysisFeedback}}
A previous AI content analysis provided the following feedback. Please focus on addressing these points:
{{#if aiAnalysisFeedback.perplexityIndicator}}
- Perplexity was assessed as '{{aiAnalysisFeedback.perplexityIndicator}}'. If it was 'low', strive to increase perplexity by varying sentence structures, using less predictable vocabulary, and incorporating more nuanced phrasing. Reason given for assessment: "{{aiAnalysisFeedback.perplexityJustification}}"
{{/if}}
{{#if aiAnalysisFeedback.burstinessIndicator}}
- Burstiness was assessed as '{{aiAnalysisFeedback.burstinessIndicator}}'. If it was 'low', aim for higher burstiness by diversifying sentence lengths and structures significantly. Avoid uniformity. Reason given for assessment: "{{aiAnalysisFeedback.burstinessJustification}}"
{{/if}}
{{#if aiAnalysisFeedback.patternAnalysis}}
- The following general patterns were observed: "{{aiAnalysisFeedback.patternAnalysis}}". Actively work to mitigate these patterns.
{{/if}}
{{#if aiAnalysisFeedback.identifiedPatterns.length}}
- Specific AI-like patterns included: {{#each aiAnalysisFeedback.identifiedPatterns}}"{{{this}}}" {{/each}}. Eliminate or rephrase these specific patterns.
{{/if}}
{{#if aiAnalysisFeedback.stylisticObservations}}
- Other stylistic notes to consider: "{{aiAnalysisFeedback.stylisticObservations}}".
{{/if}}
Your primary goal is to make the text sound more natural by directly addressing these identified AI-like characteristics.
{{else}}
Humanize the text generally, focusing on natural flow, varied sentence structure, and engaging language.
{{/if}}

Rewrite the HTML content to be more human-like. Vary sentence structure, use more common vocabulary where appropriate, and inject a natural flow. Ensure all HTML structure (headings, paragraphs, lists) is preserved.
Return only the humanized HTML content in the 'humanizedHtmlContent' field.
`,
});

const advancedHumanizeTextFlow = ai.defineFlow(
  {
    name: 'advancedHumanizeTextFlow',
    inputSchema: AdvancedHumanizeTextInputSchema,
    outputSchema: AdvancedHumanizeTextOutputSchema,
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
