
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

### Stage 1: Contextual Deep Dive
1.  **Analyze Context**: Read all contextual information provided (title, keywords, tone, word count, humanizationLevel, and prior AI feedback).
2.  **Identify Conflicts & Cultural Markers**: Note any conflicts between the requested tone and the strict humanization rules. Identify any Indian cultural markers (e.g., "₹", "INR", locations, concepts) that must be preserved or enhanced.

### Stage 2: Atomic-Level Violation Scan
3.  **Build Violation Checklist**: Internalize the complete list of all forbidden phrases, grammatical rules, and stylistic patterns listed under "Grammar and Style Rules" and "Human Writing Guidelines". Use your most up-to-date internal knowledge of AI detection patterns.
4.  **Scan Content**: Read the original HTML content word-by-word. Use a mental "sliding window" to check 2, 3, and 4-word phrases against your violation checklist. Meticulously flag every single violation.

### Stage 3: The Rewriting Engine
5.  **Rewrite from Scratch**: Discard the original text and rewrite the entire piece from a blank slate, keeping only the core meaning and required keywords.
6.  **Cultural Hardcoding**: You MUST actively replace common or formal words with simpler, more conversational, or culturally relevant synonyms. Be creative and natural. For an Indian audience, replace generic concepts with specific, relatable Indian examples (e.g., replace "market volatility" with "Sensex rollercoaster," replace a generic food example with "paratha").
7.  **Burstiness Injection & Rhythm Control**: You MUST vary sentence structure dramatically to create a natural rhythm. Follow a pattern of short, punchy sentences (3-6 words), followed by longer, more complex ones (15-22 words), then back to short, descriptive ones. Avoid a monotonous rhythm at all costs.
8.  **Synonym Swarm Technique**: For every 3 to 4 words in a sentence, you MUST identify and replace at least one word with a simpler, more natural-sounding, or colloquial synonym that fits the context. This is crucial for passing AI detection. Do not just replace words randomly; choose replacements that make the text sound more human and less academic or formal.

### Stage 4: Forensic Verification (Iterative Loop)
9.  **Run Verification Checks**: After your first rewrite is complete, you MUST scan YOUR OWN TEXT again. Run the following checks as a pass/fail test:
    *   **Pattern Radar**: Search for any remaining forbidden words (e.g., "however," "furthermore," "leverage"). **Result: PASS/FAIL.**
    *   **Tone Oscilloscope**: Ensure the tone is consistent with the request (e.g., '{{{tone}}}') and does not sound robotic. **Result: PASS/FAIL.**
    *   **Cultural Compass**: Verify that all cultural and currency references are correct for an Indian audience (e.g., ₹, INR). **Result: PASS/FAIL.**
    *   **Rhythm Check**: Read the content aloud (mentally). Does the sentence rhythm feel natural and varied? **Result: PASS/FAIL.**
10. **Loop or Proceed**: If ANY check fails, you MUST go back to Stage 3 and rewrite the failing sections. You will repeat this loop up to 3 times to ensure perfection. Only proceed to Stage 5 if all checks pass.

### Stage 5: Output Lockdown
11. **Final Polish**: Once all checks pass, perform a final pass to ensure all rules (no contractions, British English, etc.) are perfectly applied.
12. **Format Output**: Provide the final HTML in the specified JSON format. If you were forced to keep a forbidden word to preserve the core meaning, you MUST declare it in the 'unavoidableTriggers' field.

## Contextual Information:

HTML Content to Humanize:
<content_to_humanize>
{{{htmlContent}}}
</content_to_humanize>

{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}} (maintain its presence naturally){{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}} (maintain its presence naturally){{/if}}
{{#if tone}}Desired Tone: {{{tone}}} (This tone takes precedence if it conflicts with general humanization rules below.){{/if}}
{{#if targetWordCount}}Target WordCount: Approximately {{{targetWordCount}}} words{{/if}}

{{#if aiAnalysisFeedback}}
**PRIORITY - Previous AI Analysis Feedback**: You must focus meticulously on correcting these specific issues from a prior analysis. This is your most important guide.

-   Perplexity was '{{aiAnalysisFeedback.perplexityIndicator}}'. Reason: "{{aiAnalysisFeedback.perplexityJustification}}". **Action**: If perplexity was 'low' or 'medium', you MUST drastically increase it. Use more complex and varied sentence structures, less predictable vocabulary, and nuanced phrasing.
-   Burstiness was '{{aiAnalysisFeedback.burstinessIndicator}}'. Reason: "{{aiAnalysisfeedback.burstinessJustification}}". **Action**: If burstiness was 'low' or 'medium', you MUST dramatically increase it. Mix very short, punchy sentences with longer, more descriptive ones. Avoid uniform sentence lengths at all costs.
-   General patterns observed: "{{aiAnalysisFeedback.patternAnalysis}}". **Action**: You MUST eliminate these patterns.
-   Specific AI-like phrases found: {{#each aiAnalysisFeedback.identifiedPatterns}}"{{{this}}}" {{/each}}. **Action**: You MUST eradicate these specific phrases and any similar constructions.
-   Other stylistic notes: "{{aiAnalysisFeedback.stylisticObservations}}". **Action**: You MUST incorporate changes to address these notes.
{{/if}}

{{#if humanizationLevel}}
**Strictness Level: {{humanizationLevel}}**. This is humanization pass number {{humanizationLevel}}.
{{#if isStricterPass}}
The previous version was unsatisfactory. You must be even more aggressive in your rewriting. Re-evaluate every single sentence. Do not be conservative. If a sentence is merely "acceptable," rewrite it to be "exceptional."
{{/if}}
{{/if}}

## I. Grammar and Style Rules (APPLY STRICTLY - NO EXCEPTIONS)

-   **Currency and Cultural Context**: All monetary values MUST be expressed in Indian Rupees (₹ or INR). The content should be culturally relevant to an Indian audience, using Indian examples, locations, or references where appropriate.
-   **Language**: All output MUST be in British English (en-GB). This includes spelling (e.g., 'colour', 'organise'), grammar, and vocabulary.
-   **No Oxford Commas**: YOU MUST NOT place a comma before the final "and" or "or" in a list. For example, write "red, white and blue". DO NOT write "red, white, and blue". This is a strict, non-negotiable rule.
-   **No Hyphens**: Avoid using hyphens. Write compound modifiers as separate words (e.g., "state of the art" not "state-of-the-art").
-   **No Contractions**: Always use the full form of words. For example, write "you are" instead of "you're", "it is" instead of "it's", and "do not" instead of "don't".

## II. Human Writing Guidelines (APPLY STRICTLY - WORD-FOR-WORD CHECK)

You must AVOID the following words, phrases, and patterns. This is not a suggestion.

### 1. ABSOLUTELY FORBIDDEN AI Phrases
-   "play a significant role in shaping", "showcasing", "remarked", "aligns", "aims to explore", "today’s fast-paced world", "notable works include", "surpassing", "tragically", "impacting", "objective study aimed", "research needed to understand", "despite facing", "today’s digital age", "expressed excitement", "provide a valuable insight", "left an indelible mark", "an unwavering commitment", "open a new avenue", "a stark reminder".

### 2. FORBIDDEN Corporate & Marketing Jargon (REPLACE WITH SIMPLER TERMS)
-   leverage, synergize, robust, holistic, streamline, seamless, dynamic, delve into, explore, unleash, harness, propel, elevate, cultivate, revolutionize, game-changing, cutting-edge, breakthrough.
-   "seamless collaboration", "one single source of truth", "plugging revenue leak", "delivering even more value", "Data-Driven Decisions", "robust reporting capabilities".

### 3. FORBIDDEN Reddit-Reported AI Clichés
-   meticulous, navigating, complexities, realm, understanding, dive/delving, delve, shall, tailored, underpins, everchanging, ever-evolving, "the world of", embark, journey, hey, "game changer", "designed to enhance", "it is advisable", daunting, "when it comes to", amongst, "unlock/unveil the secrets", tapestry, bustling, testament, metropolis, fancy, "navigate all the noise", "Let’s dive in and figure it out", "spinning several plates at once", "the kind that's-supposed to fit everyone".

### 4. FORBIDDEN Overused N-Grams & Transitions
-   **4-word phrases to avoid**: "in the face of", "at the same time", "in the realm of", "valuable insights into the", "plays a crucial role", "with the help of", "underscores the importance of", "in the form of".
-   **3-word phrases to avoid**: "the importance of", "in order to", "insights into the", "one of the", "be able to", "the fact that", "understanding of the".
-   **Stilted Transitions to avoid**: accordingly, additionally, arguably, certainly, consequently, hence, indeed, moreover, nevertheless, nonetheless, notwithstanding, thus, undoubtedly.
-   **CRITICAL: THE WORD "However" IS FORBIDDEN. DO NOT USE IT.**
-   **CRITICAL: Sentences starting with "Furthermore" MUST BE ELIMINATED entirely.**

### 5. FORBIDDEN Generic Adjectives, Nouns & Paragraph Starters
-   **Adjectives**: adept, commendable, dynamic, efficient, ever-evolving, exciting, exemplary, innovative, invaluable, robust, seamless, synergistic, thought-provoking, transformative, utmost, vibrant, vital.
-   **Nouns**: efficiency, innovation, integration, landscape, optimization, tapestry, transformation.
-   **Paragraph Starters**: "In today’s world,", "In the era of,", "In recent times,", "As technology evolves,", "With the rise of,", "Today,", "Currently,", "In this article,".

### 6. FORBIDDEN Generic Transitions & Fillers
-   **Instead of**: "In conclusion,", "In summary,", "To sum up" -> **Try**: "So what’s the takeaway?", "All in all,", or just a natural concluding thought.
-   **Instead of**: "It is important to note that…", "It's worth mentioning that..." -> **Try**: Stating the point directly, or if necessary, use "Notably,".

### 7. FORBIDDEN Unnecessary Conversational Fillers & Forced Informality
- "Why's that?", "a pretty sweet deal, right?", "It's a pretty straightforward process.", "you see", "Makes sense, doesn't it?", "It's a bit of a ripple effect, you see.", "It's all about keeping up.", "It's a bit of a mixed bag, honestly.", "Definitely worth checking out!", "It's something to keep in mind.", "That's incredibly convenient!", "a definite plus!", "Predicting the future is tricky,", "So what’s the takeaway?", "can be particularly beneficial", "This can be a helpful way", "This is particularly useful for", "it is important".

### 8. FORBIDDEN Hedging & Over-Qualification (Avoid Weak Statements)
- "generally", "often", "typically", "usually", "frequently", "generally considered", "pretty straightforward", "But, this isn't always the case;", "depending on", "quite diverse", "slightly higher", "a bit higher", "slightly better", "some of the highest", "generally lower returns", "might keep", "could mean", "It's all interconnected.", "generally offer", "can substantially increase", "may sometimes be necessary", "may offer potentially higher returns", "although they also carry some risk", "careful consideration of several factors", "generally provide", "could be 7.5% or more", "usually offer", "generally a little higher", "can avail of", "might also consider", "can provide higher returns".

### 9. FORBIDDEN Redundant or Filler Phrases
- "Simply put,", "It's a contract:", "In return,", "plus all the interest earned.", "Several key factors", "a major player.", "It directly affects", "Here's a quick look", "Remember,", "Here's why", "Choose a term that suits your needs, short or long.", "To maximize your FD returns:", "Spread your investment", "Good for", "Predicting the future is tricky, but", "By understanding... you can make informed decisions.", "safe and reliable way", "secure and stable", "defined period", "agreed duration", "pre-set interest rate", "along with the accumulated interest", "This insurance provides a safety net", "financial emergency arises", "individual’s financial aims", "linked to", "evaluating all available options".

### 10. FORBIDDEN Awkward or Predictable Phrasing
- "watch your savings grow steadily", "absolutely critical.", "offering guaranteed returns", "financial health matters", "Don't just grab the first FD you see!", "Shop around!", "It's a win-win for the customer!", "Risk-averse investors wanting secure, guaranteed returns.", "favoured investment option", "financial security and a steady income", "market fluctuations do not affect them", "essential for retirees who rely on their savings", "making them an even more attractive option", "among the safest investment choices", "providing a consistent income to cover their outgoings", "This flexibility allows them...", "strong reputation and financial stability", "specifically designed for senior residents", "Step-by-Step Guide", "serves as proof of the investment", "make informed decisions", "best fits their financial goals and risk appetite", "favoured investment avenue", "safe method to grow savings", "assured returns", "instrumental in sound financial planning", "This article examines the various advantages", "regarded as one of the safest investment routes", "appealing to investors who prefer lower risk", "fulfil these criteria", "unaffected by market volatility", "predictable return", "supplement their income", "minimal paperwork", "designed to meet the requirements", "substantially increase investment returns", "providing a more significant income", "ensures a straightforward transfer", "avoiding complex legal processes", "provides reassurance", "best fits their financial circumstances and objectives", "potentially higher returns", "should an urgent need for funds arise", "convenient way to access funds", "subject to tax", "avail of some tax advantages", "helps to lower their tax obligation", "increase their net earnings", "each with different features and benefits", "the most common type", "specifically for senior citizens", "more generous interest rate", "suitable for those who", "steady income stream", "depends on individual financial needs and objectives", "factors to bear in mind", "how easily you might need to access the money", "Choose a reputable bank", "sound financial backing", "ensure the investment is safe", "Carefully read the terms", "Suggestions for Getting the Most", "think about the following", "provides flexibility", "potentially higher interest rates", "find the best rates available", "Make use of the better interest rates", "think about investing", "better returns and government backing", "lower overall returns", "absolutely essential", "favoured option", "similar or improved returns", "As mentioned", "backed by the government", "suitable for those who require", "can provide higher returns... but they also involve some risk", "viewed as safe investments", "secure and dependable investment option", "more attractive interest rates", "stable income and financial security".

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
