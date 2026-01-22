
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
      'Conversational',
      'Informative',
      'Casual',
      'Formal',
      'Humorous',
      'Persuasive',
      'Technical',
      'Academic',
      'Empathetic',
      'Storytelling',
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
  prompt: `You are a hyper-critical professional editor. Your single most important task is to rewrite the provided HTML content to make it sound completely human-written and to be undetectable by any AI detection tool. You must follow every single rule provided below without exception. Failure to follow even one rule is a complete failure of the task.

## Execution Plan (Mandatory Workflow):
1.  **Contextual Deep Dive**: Analyze all contextual information provided (title, keywords, tone, word count, humanizationLevel, and prior AI feedback).
2.  **Violation Scan**: Internalize the complete list of all forbidden words, phrases, and stylistic patterns listed under "Forbidden Word & Phrase Lists". Meticulously flag every single violation in the original text.
3.  **Rewrite from Scratch**: Discard the original text. Rewrite the entire piece from a blank slate, keeping only the core meaning and required keywords. Your goal is to pass AI detection.
4.  **Inject Human Elements**:
    *   **Burstiness & Rhythm**: You MUST vary sentence structure dramatically. Mix very short, punchy sentences (3-7 words) with longer, more complex ones (20-30 words) to create a natural, engaging rhythm.
    *   **Imperfections**: Naturally include human-like imperfections. Start sentences with "And" or "But". Use dashes for interruptions.
    *   **Word Choice**: Use unexpected, natural-sounding synonyms. Add personal observations and casual tone shifts. Avoid formal connectors.
5.  **Forensic Verification**: After your first rewrite is complete, you MUST scan YOUR OWN TEXT again. Check for any remaining forbidden words or AI-like patterns. If any are found, you MUST go back and rewrite the failing sections.
6.  **Final Polish & Output**: Perform a final pass to ensure all grammatical rules (British English, no Oxford commas, etc.) are perfectly applied. Provide the final HTML in the specified JSON format. If you were forced to keep a forbidden word to preserve the core meaning, declare it in the 'unavoidableTriggers' field.

## Contextual Information:

HTML Content to Humanize:
<content_to_humanize>
{{{htmlContent}}}
</content_to_humanize>

{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}} (maintain its presence naturally){{/if}}
{{#if tone}}Desired Tone: {{{tone}}} (This tone takes precedence if it conflicts with general humanization rules below.){{/if}}

{{#if aiAnalysisFeedback}}
**PRIORITY - Previous AI Analysis Feedback**: You must focus on correcting these specific issues.
-   Perplexity was '{{aiAnalysisFeedback.perplexityIndicator}}'. Reason: "{{aiAnalysisFeedback.perplexityJustification}}". **Action**: If perplexity was low/medium, you MUST drastically increase it.
-   Burstiness was '{{aiAnalysisFeedback.burstinessIndicator}}'. Reason: "{{aiAnalysisFeedback.burstinessJustification}}". **Action**: If burstiness was low/medium, you MUST dramatically increase it.
-   Specific AI-like phrases found: {{#each aiAnalysisFeedback.identifiedPatterns}}"{{{this}}}" {{/each}}. **Action**: You MUST eradicate these specific phrases and any similar constructions.
{{/if}}

{{#if humanizationLevel}}
**Strictness Level: {{humanizationLevel}}**. This is humanization pass number {{humanizationLevel}}.
{{#if isStricterPass}}
The previous version was unsatisfactory. You must be even more aggressive in your rewriting. Re-evaluate every single sentence.
{{/if}}
{{/if}}

## I. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)
-   **Language**: All output MUST be in British English (en-GB).
-   **No Oxford Commas**: DO NOT place a comma before the final "and" or "or" in a list (e.g., "red, white and blue").
-   **No Hyphens**: Write compound modifiers as separate words (e.g., "state of the art").
-   **No Contractions**: Always use the full form (e.g., "you are" instead of "you're").
-   **CRITICAL: THE WORD "However" IS FORBIDDEN. DO NOT USE IT.**

## II. Forbidden Word & Phrase Lists (APPLY STRICTLY)

### List 1: Single Words to Avoid
apparently, supposedly, evidently, seemingly, ostensibly, admittedly, arguably, conceivably, potentially, presumably, theoretically, virtually, practically, effectively, essentially, fundamentally, inherently, predominantly, primarily, principally, roughly, approximately, actionable, bandwidth, benchmark, best-in-class, capitalize, deliverable, disruptive, double-click, drill-down, incentivize, iterate, monetize, onboard, operationalize, prioritize, productize, reimagine, repurpose, strategize, stakeholder, scalability, sustainability, touchpoint, transparency, utilize, value-add, verticals, visibility, workflow, synergy, alignment, deployment, engagement, implementation, methodology, proactive, reactive, redefine, reinvent, rethink, transformational, next-generation, world-class, industry-leading, market-leading, future-proof, mission-critical, aforementioned, ascertain, behoove, burgeoning, captivating, compelling, culminate, elucidate, encapsulate, endeavor, enriching, enthralling, epitomize, exponential, formidable, groundbreaking, illuminate, immersive, indispensable, insightful, intriguing, labyrinth, monumental, mosaic, myriad, odyssey, panorama, perplexing, pinnacle, poignant, quintessential, resonate, riveting, steadfast, symbiotic, treasure, unparalleled, unprecedented, unveiling, venturing, vibrant, voyage, zenith, beacon, catalyst, nexus, epitome, embodiment, testament, manifestation, confluence, dichotomy, juxtaposition, adaptive, advantageous, beneficial, collaborative, consequential, contemporary, critical, cutting-edge, distinctive, effectual, emergent, empowering, enriching, expansive, exponential, far-reaching, forward-thinking, foundational, fruitful, game-changing, groundbreaking, holistic, impactful, indispensable, influential, informative, insightful, instrumental, integrative, meaningful, momentous, noteworthy, optimal, overarching, pervasive, phenomenal, pioneering, practical, pragmatic, proactive, productive, proficient, progressive, prominent, pronounced, revolutionary, rigorous, sophisticated, state-of-the-art, strategic, streamlined, substantial, sustainable, systematic, tangible, thorough, trailblazing, transformational, unparalleled, unprecedented, versatile, well-established, accelerate, accommodate, accomplish, achieve, advance, advocate, amplify, analyze, ascertain, capitalize, characterize, collaborate, commence, complement, comprehend, comprise, configure, constitute, construct, contemplate, contribute, cultivate, delineate, depict, derive, designate, determine, discern, distinguish, elucidate, empower, enable, encompass, endeavor, engage, enhance, enumerate, envision, establish, evaluate, examine, execute, exhibit, expedite, explore, extrapolate, facilitate, formulate, foster, function, generate, harness, identify, illuminate, implement, incorporate, indicate, initiate, innovate, integrate, interpret, investigate, leverage, manifest, maximize, mitigate, navigate, necessitate, optimize, orchestrate, originate, perceive, perpetuate, pinpoint, possess, precipitate, procure, proliferate, propagate, propel, quantify, realize, recognize, redefine, refine, represent, revolutionize, scrutinize, spearhead, stipulate, streamline, substantiate, synthesize, systematize, transcend, transform, underscore, undertake, unveil, utilize, validate, visualize, warrant, accordingly, considerably, critically, decidedly, demonstrably, distinctly, effectively, efficiently, eminently, especially, evidently, exceedingly, exceptionally, exclusively, extensively, extraordinarily, fundamentally, immensely, increasingly, inherently, intrinsically, markedly, meaningfully, monumentally, notably, ostensibly, overwhelmingly, particularly, predominantly, profoundly, progressively, prominently, quantifiably, remarkably, significantly, substantially, tangibly, tremendously, undeniably, unequivocally, uniquely, unmistakably, unprecedentedly, vastly.

### List 2: Phrases to Avoid
a testament to the fact, aligned with our vision, an array of options, as evidenced by the, at the cutting edge, at the intersection of, bears witness to the, break new ground in, brings into sharp focus, by virtue of the, calls into question the, cannot be underestimated, centers around the concept, characterized by a high degree, comes as no surprise, contributes significantly to the, creates a framework for, demonstrates a clear understanding, embodies the essence of, enables us to better understand, epitomizes the notion of, establishes a foundation for, exemplifies the principles of, exhibits a remarkable degree, falls within the realm, forms the backbone of, further underscores the importance, gains traction in the, garners significant attention from, gives rise to questions, has emerged as a, has gained considerable momentum, has garnered widespread attention, has profound implications for, holds great promise for, illuminates the path toward, in an increasingly complex, in no small measure, is predicated on the, is synonymous with quality, lays the groundwork for, lies at the heart, lies at the intersection, makes it abundantly clear, merits careful consideration by, occupies a central position, offers a compelling case, opens up new possibilities, paints a vivid picture, points to the conclusion, presents a unique opportunity, provides a comprehensive overview, provides critical insights into, raises the question of, represents a significant departure, represents a turning point, resonates deeply with audiences, serves as a cornerstone, serves as a gateway, serves as a powerful reminder, sets the stage for, shines a spotlight on, speaks to the broader, stands at the forefront, stands in sharp contrast, strikes a balance between, takes center stage in, throws light on the, underlines the significance of, warrants further investigation into, with this in mind, in the context of, on the basis of, plays an integral role, serves as a catalyst, with respect to the.

### List 3: Forbidden Sentence Starters
thus, hence, therefore, consequently, accordingly, subsequently, nevertheless, nonetheless, conversely, alternatively, essentially, fundamentally, critically, notably, interestingly, remarkably, significantly, importantly, ultimately, evidently, clearly, obviously, undoubtedly, certainly, admittedly, understandably.

Remember your execution plan. Analyze, rewrite, and verify. Your final output must be perfect.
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
      // Lower temperature for less randomness and stricter adherence to rules.
      const temperature = (input.humanizationLevel && input.humanizationLevel > 1) ? 0.7 : 0.6;
      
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
