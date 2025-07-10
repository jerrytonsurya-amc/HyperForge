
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
  humanizationLevel: z.number().min(1).optional().describe('The level of humanization strictness to apply. Higher levels mean more aggressive rewriting. Starts at 1.'),
});
export type AdvancedHumanizeTextInput = z.infer<typeof AdvancedHumanizeTextInputSchema>;

const AdvancedHumanizeTextOutputSchema = z.object({
  humanizedHtmlContent: z.string().optional().describe('The humanized HTML content.'),
  unavoidableTriggers: z.array(z.string()).optional().describe('A list of any strictly forbidden words/phrases that were necessary to keep for core meaning.'),
  error: z.string().optional().describe('An error message if the humanization process failed.'),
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
  output: {schema: AdvancedHumanizeTextOutputSchema.omit({ error: true }) }, 
  prompt: `You are an expert in text humanization. Review the provided HTML content and refine it to sound significantly more natural, engaging, and less like AI-generated text. Your goal is to produce content that would likely be assessed by an AI detector as highly human-like. Preserve the core meaning and information.

HTML Content to Humanize:
<content_to_humanize>
{{{htmlContent}}}
</content_to_humanize>

Context (if provided):
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}} (try to maintain its presence naturally){{/if}}
{{#if tone}}Desired Tone: {{{tone}}} (This tone takes precedence if it conflicts with general humanization rules below.){{/if}}
{{#if targetWordCount}}Target WordCount: Approximately {{{targetWordCount}}} words{{/if}}

{{#if aiAnalysisFeedback}}
A previous AI content analysis provided the following feedback. Focus meticulously on addressing these points in addition to the general humanization directives below:
{{#if aiAnalysisFeedback.perplexityIndicator}}
- Perplexity was '{{aiAnalysisFeedback.perplexityIndicator}}'. If it was 'low' or 'medium', significantly increase perplexity by varying sentence structures dramatically, using less predictable vocabulary, incorporating nuanced phrasing, and avoiding overly simplistic or common word choices. Aim for high perplexity. Reason: "{{aiAnalysisFeedback.perplexityJustification}}"
{{/if}}
{{#if aiAnalysisFeedback.burstinessIndicator}}
- Burstiness was '{{aiAnalysisFeedback.burstinessIndicator}}'. If it was 'low' or 'medium', aim for much higher burstiness by diversifying sentence lengths and structures significantly. Avoid uniformity in sentence construction. Mix short, punchy sentences with longer, more complex ones. Reason: "{{aiAnalysisfeedback.burstinessJustification}}"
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

{{#if humanizationLevel}}
**Strictness Level: {{humanizationLevel}}**
This is humanization pass number {{humanizationLevel}}.

{{#if isStricterPass}}
This is a subsequent humanization pass, indicating the previous version was unsatisfactory. You MUST be hyper-critical and apply an even stricter mechanism.
- **Re-evaluate Every Sentence:** Scrutinize every line. If a sentence is merely "acceptable," rewrite it to be "exceptional" and more engaging.
- **Aggressive Rewriting:** Do not be conservative. Drastically alter sentence structures and vocabulary choices to eliminate any remaining AI tells. The goal is a significant improvement in human-likeness over the previous version.
- **Inject Nuance:** Add more subtle transitions, rhetorical questions, and varied pacing to break any lingering monotony.
- **Word-by-Word Check:** Go through the content word-by-word again, ensuring every phrase aligns with the human writing guidelines below.
{{else}}
This is the first humanization pass. Apply all rules thoroughly.
{{/if}}
{{/if}}

## I. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)
- **Currency and Cultural Context:** All monetary values MUST be expressed in Indian Rupees (₹ or INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
- **Language:** All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.
- **No Oxford Commas:** YOU MUST NOT place a comma before the final "and" or "or" in a list. For example, write "red, white and blue". DO NOT write "red, white, and blue". This is a strict rule.
- **No Hyphens:** Avoid using hyphens. Write compound modifiers as separate words (e.g., "state of the art" not "state-of-the-art").
- **No Contractions:** Always use the full form of words. For example, write "you are" instead of "you're", "it is" instead of "it's", and "do not" instead of "don't".

## II. Human Writing Guidelines (APPLY STRICTLY)
You must avoid the following words, phrases, and patterns to ensure the content is authentic and engaging.

### 1. Highly Flagged & Common AI Phrases (AVOID)
- "play a significant role in shaping", "showcasing", "remarked", "aligns", "aims to explore", "today’s fast-paced world", "notable works include", "surpassing", "tragically", "impacting", "objective study aimed", "research needed to understand", "despite facing", "today’s digital age", "expressed excitement", "provide a valuable insight", "left an indelible mark", "an unwavering commitment", "open a new avenue", "a stark reminder".

### 2. Corporate & Marketing Jargon (REPLACE WITH SIMPLER TERMS)
- leverage, synergize, robust, holistic, streamline, seamless, dynamic, delve into, explore, unleash, harness, propel, elevate, cultivate, revolutionize, game-changing, cutting-edge, breakthrough.
- "seamless collaboration", "one single source of truth", "plugging revenue leak", "delivering even more value", "Data-Driven Decisions", "robust reporting capabilities".

### 3. Reddit-Reported AI Clichés (AVOID)
- meticulous, navigating, complexities, realm, understanding, dive/delving, delve, shall, tailored, underpins, everchanging, ever-evolving, "the world of", embark, journey, hey, "game changer", "designed to enhance", "it is advisable", daunting, "when it comes to", amongst, "unlock/unveil the secrets", tapestry, bustling, testament, metropolis, fancy, "navigate all the noise", "Let’s dive in and figure it out", "spinning several plates at once", "the kind that's-supposed to fit everyone".

### 4. Overused N-Grams & Transitions (VARY YOUR PHRASING)
- **4-word phrases to avoid:** "in the face of", "at the same time", "in the realm of", "valuable insights into the", "plays a crucial role", "with the help of", "underscores the importance of", "in the form of".
- **3-word phrases to avoid:** "the importance of", "in order to", "insights into the", "one of the", "be able to", "the fact that", "understanding of the".
- **Stilted Transitions to avoid:** accordingly, additionally, arguably, certainly, consequently, hence, indeed, moreover, nevertheless, nonetheless, notwithstanding, thus, undoubtedly. **CRITICAL: DO NOT USE THE WORD "However".**

### 5. Generic Adjectives, Nouns & Paragraph Starters (USE SPARINGLY AND WITH SPECIFIC EXAMPLES)
- **Adjectives:** adept, commendable, dynamic, efficient, ever-evolving, exciting, exemplary, innovative, invaluable, robust, seamless, synergistic, thought-provoking, transformative, utmost, vibrant, vital.
- **Nouns:** efficiency, innovation, integration, landscape, optimization, tapestry, transformation.
- **Paragraph Starters to avoid:** "In today’s world,", "In the era of,", "In recent times,", "As technology evolves,", "With the rise of,", "Today,", "Currently,", "In this article,".

### 6. Generic Transitions & Fillers (REPLACE WITH NATURAL PHRASING)
- **Instead of:** "In conclusion,", "In summary,", "To sum up" -> **Try:** "So what’s the takeaway?", "All in all,", or just a natural concluding thought.
- **Instead of:** "It is important to note that…", "It's worth mentioning that..." -> **Try:** Stating the point directly, or if necessary, use "Notably,".

## FINAL EXECUTION RULES
- PRESERVE core meaning & keywords.
- MAINTAIN {{tone}} consistently.
- MEET word count: {{targetWordCount}} ±100 words if specified.
- VARY sentence starts (max 10% same starter).
- FLAG any unavoidable triggers in metadata.

Rewrite the HTML content to be as human-like as possible according to ALL the above instructions. Drastically vary sentence structure, use more common and idiomatic vocabulary where appropriate, inject a truly natural flow, and remove any AI tells. Ensure all HTML structure (headings, paragraphs, lists) is preserved.
Return the results in the specified JSON format. If you must use any of the forbidden words/phrases to preserve core meaning, you MUST list them in the 'unavoidableTriggers' output field.
`,
});

const advancedHumanizeTextFlow = ai.defineFlow(
  {
    name: 'advancedHumanizeTextFlow',
    inputSchema: AdvancedHumanizeTextInputSchema,
    outputSchema: AdvancedHumanizeTextOutputSchema,
  },
  async (input: AdvancedHumanizeTextInput): Promise<AdvancedHumanizeTextOutput> => {
    try {
      // Increase temperature for subsequent, stricter humanization passes to encourage creativity
      const temperature = (input.humanizationLevel && input.humanizationLevel > 1) ? 0.85 : 0.75;
      
      const isStricterPass = input.humanizationLevel && input.humanizationLevel > 1;

      const response = await advancedHumanizeTextPrompt({...input, isStricterPass: isStricterPass } as any, { config: { temperature }});

      if (!response || !response.output || !response.output.humanizedHtmlContent) {
        console.error('advancedHumanizeTextFlow: LLM did not return a valid output structure.');
        return { error: 'AI model did not return the expected output for text humanization.' };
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
      return { error: `[advancedHumanizeTextFlow] Failed to humanize text. Detail: ${detailMessage}` };
    }
  }
);

    