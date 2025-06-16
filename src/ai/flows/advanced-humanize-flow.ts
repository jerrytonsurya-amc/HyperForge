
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
  config: { temperature: 0.7 }, 
  prompt: `You are an expert in text humanization. Review the provided HTML content and refine it to sound significantly more natural, engaging, and less like AI-generated text. Your goal is to produce content that would likely be assessed by an AI detector as highly human-like (e.g., scoring very low, ideally below 15% on an AI-generated scale if it were re-evaluated). Preserve the core meaning and information.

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
A previous AI content analysis provided the following feedback. Focus meticulously on addressing these points to make the text sound much more human:
{{#if aiAnalysisFeedback.perplexityIndicator}}
- Perplexity was '{{aiAnalysisFeedback.perplexityIndicator}}'. If it was 'low' or 'medium', significantly increase perplexity by varying sentence structures dramatically, using less predictable vocabulary, incorporating nuanced phrasing, and avoiding overly simplistic or common word choices. Aim for high perplexity. Reason: "{{aiAnalysisFeedback.perplexityJustification}}"
{{/if}}
{{#if aiAnalysisFeedback.burstinessIndicator}}
- Burstiness was '{{aiAnalysisFeedback.burstinessIndicator}}'. If it was 'low' or 'medium', aim for much higher burstiness by diversifying sentence lengths and structures significantly. Avoid uniformity in sentence construction. Mix short, punchy sentences with longer, more complex ones. Reason: "{{aiAnalysisFeedback.burstinessJustification}}"
{{/if}}
{{#if aiAnalysisFeedback.patternAnalysis}}
- General patterns observed: "{{aiAnalysisFeedback.patternAnalysis}}". Actively work to eliminate these. This includes common AI sentence starters, repetitive transition words, or a consistently formal/robotic tone if not appropriate.
{{/if}}
{{#if aiAnalysisFeedback.identifiedPatterns.length}}
- Specific AI-like patterns included: {{#each aiAnalysisFeedback.identifiedPatterns}}"{{{this}}}" {{/each}}. Eradicate or thoroughly rephrase these specific instances and similar constructions.
{{/if}}
{{#if aiAnalysisFeedback.stylisticObservations}}
- Other stylistic notes: "{{aiAnalysisFeedback.stylisticObservations}}". Incorporate changes based on these to improve naturalness, flow, and engagement.
{{/if}}
Your primary goal is to make the text sound highly natural by comprehensively addressing these identified AI-like characteristics. Aim for a result that would convincingly pass as human-written and likely achieve a very low AI-generated score (e.g., under 15%) upon re-evaluation.
{{else}}
Humanize the text generally, focusing deeply on natural flow, varied sentence structure, engaging language, and eliminating any AI-like predictability. Aim for a result that would convincingly pass as human-written and likely achieve a very low AI-generated score (e.g., under 15%) upon re-evaluation.
{{/if}}

Rewrite the HTML content to be as human-like as possible. Drastically vary sentence structure, use more common and idiomatic vocabulary where appropriate, inject a truly natural flow, and remove any AI tells. Ensure all HTML structure (headings, paragraphs, lists) is preserved.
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

    