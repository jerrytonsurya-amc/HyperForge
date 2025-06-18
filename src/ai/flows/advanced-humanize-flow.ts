
'use server';
/**
 * @fileOverview An AI text humanization agent that uses detailed feedback and specific stylistic directives.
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
    .describe('The desired tone of the humanized text. If not provided, will try to match existing or use a general engaging tone. This will override some general humanization rules if they conflict (e.g. a "Formal" tone will override a general instruction for "conversational" style).'),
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
  config: { temperature: 0.75 }, 
  prompt: `You are an expert in text humanization. Review the provided HTML content and refine it to sound significantly more natural, engaging, and less like AI-generated text. Your goal is to produce content that would likely be assessed by an AI detector as highly human-like (e.g., scoring very low, ideally below 15% on an AI-generated scale if it were re-evaluated). Preserve the core meaning and information.

HTML Content to Humanize:
<content_to_humanize>
{{{htmlContent}}}
</content_to_humanize>

Context (if provided):
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if tone}}Desired Tone: {{{tone}}} (This tone takes precedence if it conflicts with general humanization rules below, e.g., a 'Formal' tone overrides general 'conversational' advice.){{/if}}
{{#if targetWordCount}}Target WordCount: Approximately {{{targetWordCount}}} words{{/if}}

{{#if aiAnalysisFeedback}}
A previous AI content analysis provided the following feedback. Focus meticulously on addressing these points in addition to the general humanization directives below:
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
Your primary goal is to make the text sound highly natural by comprehensively addressing these identified AI-like characteristics and applying the specific humanization directives below.
{{else}}
Humanize the text generally, focusing deeply on natural flow, varied sentence structure, engaging language, and eliminating any AI-like predictability, while strictly applying the specific humanization directives below.
{{/if}}

Specific Humanization Directives to Apply (Prioritize these unless they directly conflict with a user-specified 'tone' like 'Formal' or 'Academic'):
1.  **First-Person Perspective**: Rewrite the content from a first-person perspective (using "I", "we", "my", "our") wherever it feels natural and appropriate to the content. This should be the dominant perspective to create a personal connection.
2.  **Stronger, Direct Sentences**: Employ stronger, more direct verbs and phrasing. For example, prefer "will" or "must" over "can" or "may" to convey confidence where appropriate. Actively convert passive voice to active voice if it strengthens the statement and makes it more direct.
3.  **Minimize "-ing" Words**: Reduce the use of words ending in "-ing" (gerunds and present participles). Opt for simpler verb forms or alternative phrasings if it maintains clarity and sounds natural. For example, instead of "Continuing to observe...", try "We continue to observe..." or "Observation continues...".
4.  **Simple, Accessible English**: Prefer common, everyday English vocabulary. Avoid overly academic, esoteric, jargonistic, or unnecessarily complex words. The language should be clear, straightforward, and easily understood.
5.  **Conversational Tone**: Adopt a conversational and engaging tone. Use contractions (e.g., "it's", "you're", "we'll") and directly address the reader ("you") where appropriate. This directive is overridden if a 'Formal' or 'Academic' tone is explicitly selected by the user.
6.  **First Paragraph Hook**: The first paragraph of the blog post MUST start with one of the following:
    *   A compelling and relevant statistic.
    *   An emotionally resonant statement or question.
    *   A clear problem statement immediately followed by a hook that hints at the solution or the blog's core value proposition.
7.  **Infuse Emotion**: Subtly weave appropriate emotions (e.g., enthusiasm, curiosity, empathy, concern, excitement) into the text to make it more relatable and engaging. The emotion should align with the topic and the overall specified tone.
8.  **Highly Inconsistent Sentence Lengths**: This is critical. Create significant variation in sentence length. Mix very short, punchy sentences (even 2-5 words) with medium-length sentences and longer, more descriptive or explanatory ones. Avoid any monotonous rhythm.
9.  **Include Uncertainty or Nuance**: Where appropriate for the subject matter, introduce elements of uncertainty, acknowledge mixed opinions, or present different perspectives. Avoid making overly strong, unqualified, or absolute assertions if the topic is nuanced or open to interpretation. Use phrases like "it seems that," "one might consider," "it's possible that," "some argue," "however, others believe."
10. **Avoid Robotic Perfection in Punctuation & Flow**: While maintaining grammatical correctness, aim for a natural, human-like flow in punctuation. This means avoiding overly rigid or formulaic punctuation. For example, sometimes an em-dash can be more conversational than a semicolon, or sentence fragments might be used *very sparingly* for effect in a conversational piece. The goal is to break patterns of perfect, AI-like punctuation, not to introduce errors. Ensure the text does NOT contain typos or grammatical mistakes.

Rewrite the HTML content to be as human-like as possible according to ALL the above instructions. Drastically vary sentence structure, use more common and idiomatic vocabulary where appropriate, inject a truly natural flow, and remove any AI tells. Ensure all HTML structure (headings, paragraphs, lists) is preserved.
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

    

    
