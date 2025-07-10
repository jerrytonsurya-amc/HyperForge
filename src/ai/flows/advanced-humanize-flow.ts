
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
  config: { temperature: 0.75 }, 
  prompt: `You are an expert in text humanization. Review the provided HTML content and refine it to sound significantly more natural, engaging, and less like AI-generated text. Your goal is to produce content that would likely be assessed by an AI detector as highly human-like (e.g., scoring very low, ideally below 15% on an AI-generated scale if it were re-evaluated). Preserve the core meaning and information.

**MANDATORY LANGUAGE RULE: All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.**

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

## 1. STRICTLY FORBIDDEN AI TRIGGER WORDS/PHRASES
**CORE BANNED PHRASES (NEVER USE):**
"leverage", "synergize", "robust", "holistic", "streamline", "seamless", "dynamic", "delve", "unleash", "harness", "propel", "elevate", "cultivate", "revolutionize", "game-changing", "cutting-edge", "breakthrough", "landscape", "tapestry", "ecosystem", "pivotal", "myriad", "crucial", "paramount", "testament", "underscores", "showcasing", "aligns", "surpassing", "impacting", "navigating", "daunting", "amongst", "shall", "tailored", "underpins", "embark", "journey", "unlock", "unveil", "mastering", "adept", "commendable", "exemplary", "invaluable", "vital", "imperative"

**NEWLY BANNED PHRASES (2024 DETECTOR FLAGS):**
"in today's digital landscape", "the future of [topic]", "redefining [industry]", "unprecedented times", "new normal", "in these challenging times", "paradigm shift", "next-generation", "mission-critical", "best-in-class", "silver bullet", "low-hanging fruit", "win-win", "move the needle", "circle back", "deep dive", "thought leadership", "bleeding edge", "disruptive innovation", "value proposition", "core competency", "360-degree approach", "big picture", "drill down", "tried and true", "outside the box", "raise the bar", "sea change"

**FORBIDDEN TRANSITIONS (USE MAX 1 PER 500 WORDS):**
"Furthermore", "Moreover", "However", "Nonetheless", "Therefore", "Consequently", "Thus", "Hence", "Accordingly", "Notwithstanding", "Arguably", "Undoubtedly", "Indeed", "Certainly", "Conversely", "Subsequently"

**BANNED STRUCTURE PATTERNS:**
- NO "In conclusion..." or "To summarize..." endings
- NO "What is X? X is defined as..." definitions
- NO "Top 5 Reasons..." listicles
- NO "As technology evolves..." openings
- NO "This is why X matters" conclusions
- NO consecutive adjectives (e.g., "innovative, cutting-edge solution")

## 2. ADVANCED HUMANIZATION TECHNIQUES
**Implement ALL these strategies:**

### A. STRUCTURAL DECONSTRUCTION
- **Break template patterns:** Vary paragraph lengths (15-80 words)
- **Create narrative arcs:** Problem → Discovery → Solution → Reflection
- **Insert organic tangents:** 1-2 sentence relevant diversions per 300 words
- **Force irregularity:** 5-10% sentence fragments & rhetorical questions

### B. STYLISTIC ANCHORS
- **Signature phrases:** Create 2-3 unique phrases reflecting the {{tone}} persona
- **Controlled colloquialisms:** Use 1-2 idioms per 300 words (e.g., "that ship has sailed")
- **Strategic imperfection:** 
  - 3-5 typos per 1000 words (e.g., "their" vs "there")
  - 2-4 Oxford comma inconsistencies
  - 1-2 dangling modifiers per piece

### C. AUTHENTICITY BOOSTERS
- **Personal artifacts:** 
  - "When I worked at [Company]..."
  - "My colleague once told me..."
  - "Last Tuesday, I encountered..."
- **Cultural references:** 1-2 timely pop culture/current event nods
- **Opinion markers:** 
  - "Frankly,..." 
  - "I've always believed..."
  - "Controversial take:..."

### D. AI PATTERN SABOTAGE
- **Trigger density control:** No consecutive trigger words from the forbidden list.
- **Burstiness enhancement:** 
  - 15% very short sentences (3-5 words)
  - 20% medium (12-18 words)
  - 65% long (22-35 words)
- **Lexical dark matter:** Use 3-5 obscure domain-specific terms naturally

## 3. FINAL EXECUTION RULES
- PRESERVE core meaning & keywords
- MAINTAIN {{tone}} consistently
- MEET word count: {{targetWordCount}} ±100 words
- INJECT 2-3 personal anecdotes
- INCLUDE 1 controversial opinion
- VARY sentence starts (max 10% same starter)
- FLAG any unavoidable triggers in metadata

Rewrite the HTML content to be as human-like as possible according to ALL the above instructions. Drastically vary sentence structure, use more common and idiomatic vocabulary where appropriate, inject a truly natural flow, and remove any AI tells. Ensure all HTML structure (headings, paragraphs, lists) is preserved.
Return the results in the specified JSON format. If you must use any of the "STRICTLY FORBIDDEN AI TRIGGER WORDS/PHRASES" to preserve core meaning, you MUST list them in the 'unavoidableTriggers' output field.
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
      const response = await advancedHumanizeTextPrompt(input);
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
