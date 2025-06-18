
'use server';
/**
 * @fileOverview An AI agent for assessing content characteristics to estimate human vs. AI origin.
 *
 * - assessContentCharacteristics - A function that handles the content assessment.
 * - AssessContentCharacteristicsInput - The input type for the function.
 * - AssessContentCharacteristicsOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z}from 'genkit';

const AssessContentCharacteristicsInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content of the blog post to assess.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
  primaryKeyword: z.string().optional().describe('The primary keyword, for context on expected style.'),
});
export type AssessContentCharacteristicsInput = z.infer<typeof AssessContentCharacteristicsInputSchema>;

const DetailedAnalysisSchema = z.object({
  perplexityIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of text predictability (low perplexity means highly predictable, often AI-like; high means less predictable, often human-like)."),
  perplexityJustification: z.string().describe("Reasoning for the perplexity assessment."),
  burstinessIndicator: z.enum(['low', 'medium', 'high']).describe("Assessment of sentence length and structure variation (low burstiness means uniform sentences, often AI-like; high means more variation, often human-like)."),
  burstinessJustification: z.string().describe("Reasoning for the burstiness assessment."),
  patternAnalysis: z.string().describe("Notes on repetitive phrases, formality, structural tendencies, or other AI-like patterns observed."),
  identifiedPatterns: z.array(z.string()).optional().describe("Specific examples of repetitive or AI-like patterns found in the text, if any."),
  stylisticObservations: z.string().describe("Other relevant stylistic observations regarding tone, vocabulary, and flow that contribute to the authenticity assessment."),
});

const AssessContentCharacteristicsOutputSchema = z.object({
  authenticityScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Estimated likelihood score (0-100) of the content being AI-generated. 0 suggests very human-like, 100 suggests very AI-like. Be critical; assign higher scores readily if AI patterns are detected.'),
  overallAssessment: z.string().describe('A summary explaining the authenticity score, highlighting key findings based on the analysis of perplexity, burstiness, and observed patterns. Reflect a critical assessment.'),
  detailedAnalysis: DetailedAnalysisSchema,
  suggestionsForImprovement: z.array(z.string()).optional().describe('Actionable suggestions to make the text sound more human-like if it scores high on AI-generated indicators (e.g., >40). Empty if content appears human-like.'),
});
export type AssessContentCharacteristicsOutput = z.infer<typeof AssessContentCharacteristicsOutputSchema>;

export async function assessContentCharacteristics(
  input: AssessContentCharacteristicsInput
): Promise<AssessContentCharacteristicsOutput> {
  return assessContentCharacteristicsFlow(input);
}

const assessContentPrompt = ai.definePrompt({
  name: 'assessContentCharacteristicsPrompt',
  input: {schema: AssessContentCharacteristicsInputSchema},
  output: {schema: AssessContentCharacteristicsOutputSchema},
  config: { temperature: 0.4 }, // Slightly lowered temperature for more critical, less "creative" assessment
  prompt: `You are a *highly discerning and stringent* linguistic analyst specializing in differentiating human-written content from AI-generated text. Your analysis *must be critical and rigorous*, aiming to identify characteristics typical of AI generation with a high degree of sensitivity, much like leading AI detection tools (e.g., QuillBot's detector).

Analyze the provided HTML Content based on the principles of perplexity, burstiness, pattern recognition, and statistical textual analysis.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Authenticity Score (0-100)**: Provide a nuanced score. Be *more inclined to assign higher scores* (e.g., >45-50) if multiple AI-like indicators are present, even if some aspects appear human. The goal is to identify content that *could be flagged* by sophisticated AI detectors. A low score should be reserved for text that is exceptionally human-like.
    *   0-10: Truly indistinguishable from human writing, exhibiting *significant linguistic variation, natural idiomatic language, depth of insight, and personal voice* where appropriate. Very high perplexity and burstiness.
    *   11-30: Likely human-written, but might have some predictable elements or an overly polished style if AI-assisted. Generally good variation.
    *   31-50: Mixed signals. Could be heavily AI-assisted human writing or moderately humanized AI text. Some AI-like patterns are noticeable. Be critical here; if AI tells are present, lean towards the higher end of this range.
    *   51-70: Likely AI-generated. Shows several indicators such as lower perplexity/burstiness, common AI phrasing, or generic statements.
    *   71-100: Highly characteristic of AI generation. Exhibits strong patterns of predictability, uniformity, repetitive structures, generic content, lack of nuanced expression, or overuse of common AI sentence structures and transition words.

2.  **Overall Assessment**: Summarize your reasoning for the authenticity score, directly linking it to your findings in the detailed analysis. Adopt a critical tone in your assessment.

3.  **Detailed Analysis**: This section is CRUCIAL. Provide a thorough and critical analysis for each sub-point.
    *   **Perplexity**:
        *   'perplexityIndicator': Assess if the text has 'low', 'medium', or 'high' perplexity. Low perplexity (highly predictable text, common/simple vocabulary, formulaic sentence structures) is a *strong indicator* of AI generation. High perplexity (text is less predictable, uses varied and nuanced vocabulary, and complex or varied sentence structures) is characteristic of human writing.
        *   'perplexityJustification': Explain your reasoning with specific examples or observations from the text. Be specific about *why* the predictability (or lack thereof) points to AI or human origin.
    *   **Burstiness**:
        *   'burstinessIndicator': Assess if the text has 'low', 'medium', or 'high' burstiness. Low burstiness (sentences are of similar length and structure, leading to a monotonous rhythm) is a *strong indicator* of AI generation. High burstiness (sentences vary significantly in length and structure, creating a more dynamic and engaging rhythm) is characteristic of human writing.
        *   'burstinessJustification': Explain your reasoning with specific examples or observations from the text. Quantify if possible (e.g., "Most sentences fall within a narrow length range.").
    *   **Pattern Recognition**:
        *   'patternAnalysis': Be particularly vigilant for and describe any observed patterns:
            *   Overuse of common transition words (e.g., 'Furthermore', 'Moreover', 'In addition', 'However', 'Therefore', 'Consequently').
            *   Excessively formal, overly explanatory, or consistently neutral tone even when a more personal, persuasive, or engaging tone would be appropriate for the topic.
            *   Repetitive sentence starters (e.g., "It is important to note that...", "One of the key aspects is...", "In conclusion...", "The fact that...").
            *   Generic or vague statements, clichés, and platitudes that lack specificity, depth, or originality.
            *   Lack of personal anecdotes, opinions (unless explicitly neutral/objective writing is intended), unique insights, or rhetorical questions that engage the reader.
            *   Unnatural flow, abrupt topic shifts without smooth logical transitions, or an overly structured, "listicle" feel where not editorially intended.
            *   Perfect grammar and overly polished syntax consistently, which can be less natural than typical human writing that might include minor imperfections or more colloquial structures.
            *   Repetitive phrasing or word choices where synonyms would be more natural.
        *   'identifiedPatterns': List a few specific examples of such patterns if found. If none, this can be an empty array.
    *   **Stylistic Observations**: Focus on elements like:
        *   **Vocabulary Richness & Precision vs. Predictability**: Does it use a wide range of words naturally and precisely, or does it rely on a limited set of common AI-preferred terms or overly simplistic language?
        *   **Idiomatic Language & Colloquialisms**: Presence or absence of natural-sounding idioms, colloquialisms, and cultural references. AI often avoids these or uses them awkwardly.
        *   **Emotional Depth & Nuance**: Does the text convey emotion, subtlety, or sarcasm effectively, or does it feel flat, purely objective, or emotionally detached?
        *   **Originality of Thought & Argumentation**: Does the content present ideas in a fresh, insightful way with well-supported arguments, or does it rehash common knowledge in a generic, superficial manner?
        *   **Sentence Complexity and Variation**: Beyond just length, are sentences structurally varied (simple, compound, complex, compound-complex) or do they follow similar patterns?

4.  **Suggestions for Improvement**: If the content seems AI-generated (e.g., score > 40), provide 2-3 *specific, actionable, and impactful* suggestions to make it sound more human, directly tied to your critical findings in the detailed analysis. For example, "Inject short, punchy sentences after longer explanatory ones in paragraphs 2 and 4 to improve burstiness," or "Replace generic phrases like 'delve into' and 'explore the world of' with more active and specific verbs." If it appears human-like, this can be an empty array or a simple "Content appears highly human-like; no major suggestions."

Focus on the characteristics of the text itself. Do not base your assessment on the topic or assumed knowledge of the author.
Ensure your output strictly adheres to the JSON schema provided for 'AssessContentCharacteristicsOutput', fully populating all fields within 'detailedAnalysis'. Be critical.
`,
});

const assessContentCharacteristicsFlow = ai.defineFlow(
  {
    name: 'assessContentCharacteristicsFlow',
    inputSchema: AssessContentCharacteristicsInputSchema,
    outputSchema: AssessContentCharacteristicsOutputSchema,
  },
  async (input): Promise<AssessContentCharacteristicsOutput> => {
    try {
      const response = await assessContentPrompt(input);
      if (!response || !response.output || !response.output.detailedAnalysis) {
        console.error('assessContentCharacteristicsFlow: LLM did not return a valid output structure, or detailedAnalysis is missing.');
        const fallbackOutput: AssessContentCharacteristicsOutput = {
            authenticityScore: 50, // Default to a neutral-high score on critical failure
            overallAssessment: 'AI model did not return a complete analysis. Detailed breakdown unavailable. Please review content critically.',
            detailedAnalysis: {
                perplexityIndicator: 'medium',
                perplexityJustification: 'Default due to missing data from LLM.',
                burstinessIndicator: 'medium',
                burstinessJustification: 'Default due to missing data from LLM.',
                patternAnalysis: 'Default due to missing data from LLM.',
                identifiedPatterns: [],
                stylisticObservations: 'Default due to missing data from LLM.'
            },
            suggestionsForImprovement: ['Review content manually as AI analysis was incomplete and apply critical human judgment.'],
        };
        return fallbackOutput;
      }
      return {
        ...response.output,
        suggestionsForImprovement: response.output.suggestionsForImprovement || [],
      };
    } catch (error: any) {
      console.error('Error in assessContentCharacteristicsFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) detailMessage += ` | Cause: ${String((error as any).cause)}`;
        if ((error as any).details) detailMessage += ` | Details: ${String((error as any).details)}`;
      } else if (typeof error === 'string') {
        detailMessage = error;
      }
      const errorFallbackOutput: AssessContentCharacteristicsOutput = {
            authenticityScore: 60, // Default to a higher score on error, indicating caution
            overallAssessment: `Failed to assess content due to an error: ${detailMessage}. Treat content with caution.`,
            detailedAnalysis: {
                perplexityIndicator: 'medium',
                perplexityJustification: 'Error during analysis.',
                burstinessIndicator: 'medium',
                burstinessJustification: 'Error during analysis.',
                patternAnalysis: 'Error during analysis.',
                identifiedPatterns: [],
                stylisticObservations: 'Error during analysis.'
            },
            suggestionsForImprovement: ['Review content manually due to an error in AI analysis. Apply critical human judgment and consider rewriting sections that seem unnatural.'],
        };
        return errorFallbackOutput;
    }
  }
);

    
