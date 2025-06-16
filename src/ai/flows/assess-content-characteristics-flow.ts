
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
    .describe('Estimated likelihood score (0-100) of the content being AI-generated. 0 suggests very human-like, 100 suggests very AI-like.'),
  overallAssessment: z.string().describe('A summary explaining the authenticity score, highlighting key findings based on the analysis of perplexity, burstiness, and observed patterns.'),
  detailedAnalysis: DetailedAnalysisSchema,
  suggestionsForImprovement: z.array(z.string()).optional().describe('Actionable suggestions to make the text sound more human-like if it scores high on AI-generated indicators. Empty if content appears human-like.'),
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
  config: { temperature: 0.5 },
  prompt: `You are an expert linguistic analyst specializing in differentiating human-written content from AI-generated text.
Analyze the provided HTML Content based on the principles of perplexity, burstiness, pattern recognition, and statistical textual analysis.

Contextual Information:
{{#if blogTitle}}Blog Title: {{{blogTitle}}}{{/if}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}

HTML Content to Analyze:
<content>
{{{htmlContent}}}
</content>

Analysis Instructions:
1.  **Authenticity Score (0-100)**: Provide a nuanced score. A score of 0 suggests the text is indistinguishable from human writing. A score of 100 suggests the text is very clearly and obviously AI-generated. Use the full range of the scale to reflect subtle differences. For example:
    *   0-10: Highly characteristic of human writing, natural, varied, and nuanced.
    *   11-30: Likely human-written, but might have some predictable elements or overly polished style if AI-assisted.
    *   31-50: Mixed signals. Could be heavily AI-assisted human writing or well-humanized AI text. Some AI-like patterns might be noticeable.
    *   51-70: Likely AI-generated. Shows several indicators like lower perplexity/burstiness, or common AI phrasing.
    *   71-100: Highly characteristic of AI generation. Exhibits strong patterns, uniformity, and predictability.
    Base this score on a holistic analysis of all factors below.

2.  **Overall Assessment**: Summarize your reasoning for the authenticity score, directly linking it to your findings in the detailed analysis.

3.  **Detailed Analysis**: This section is CRUCIAL. Provide a thorough analysis for each sub-point.
    *   **Perplexity**:
        *   'perplexityIndicator': Assess if the text has 'low', 'medium', or 'high' perplexity. Low perplexity (highly predictable text, common word choices, simple sentence structures) often suggests AI generation. High perplexity (less predictable, varied vocabulary, complex sentences) often suggests human writing.
        *   'perplexityJustification': Explain your reasoning with specific examples or observations from the text.
    *   **Burstiness**:
        *   'burstinessIndicator': Assess if the text has 'low', 'medium', 'high' burstiness. Low burstiness (uniform sentence lengths and structures) often suggests AI generation. High burstiness (varied sentence lengths and structures) often suggests human writing.
        *   'burstinessJustification': Explain your reasoning with specific examples or observations from the text.
    *   **Pattern Recognition**:
        *   'patternAnalysis': Describe any observed patterns like repetitive phrases, overly formal/informal language for the context, common AI sentence starters (e.g., "In conclusion...", "Furthermore...", "It is important to note..."), unnatural transitions, or other structural tendencies indicative of AI. Be specific.
        *   'identifiedPatterns': List a few specific examples of such patterns if found. If none, this can be an empty array.
    *   **Stylistic Observations**: Note any other stylistic elements (e.g., vocabulary choice, emotional tone, consistency, use of idioms, narrative flow, rhetorical devices) that contribute to your assessment.

4.  **Suggestions for Improvement**: If the content seems AI-generated (e.g., score > 30), provide 2-3 specific, actionable suggestions to make it sound more human, directly tied to your findings in the detailed analysis. For example, "Increase sentence length variation in the second paragraph," "Replace generic phrases like 'delve into' with more specific verbs," "Incorporate a brief personal anecdote or rhetorical question to enhance engagement." If it appears human-like, this can be an empty array or a simple "Content appears human-like."

Focus on the characteristics of the text itself. Do not base your assessment on the topic or assumed knowledge of the author.
Ensure your output strictly adheres to the JSON schema provided for 'AssessContentCharacteristicsOutput', fully populating all fields within 'detailedAnalysis'.
`,
});

const assessContentCharacteristicsFlow = ai.defineFlow(
  {
    name: 'assessContentCharacteristicsFlow',
    inputSchema: AssessContentCharacteristicsInputSchema,
    outputSchema: AssessContentCharacteristicsOutputSchema,
  },
  async (input) => {
    try {
      const response = await assessContentPrompt(input);
      if (!response || !response.output || !response.output.detailedAnalysis) {
        console.error('assessContentCharacteristicsFlow: LLM did not return a valid output structure, or detailedAnalysis is missing.');
        // Fallback if the detailedAnalysis is missing or the output is not as expected
        return {
            authenticityScore: 50, // Default score indicating uncertainty
            overallAssessment: 'AI model did not return a complete analysis. Detailed breakdown unavailable.',
            detailedAnalysis: {
                perplexityIndicator: 'medium',
                perplexityJustification: 'Default due to missing data from LLM.',
                burstinessIndicator: 'medium',
                burstinessJustification: 'Default due to missing data from LLM.',
                patternAnalysis: 'Default due to missing data from LLM.',
                identifiedPatterns: [],
                stylisticObservations: 'Default due to missing data from LLM.'
            },
            suggestionsForImprovement: ['Review content manually as AI analysis was incomplete.'],
        };
      }
      return {
        ...response.output,
        // Ensure suggestionsForImprovement is an array even if LLM omits it when score is low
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
      // Construct a fallback output in case of a catch
      return {
            authenticityScore: 50, 
            overallAssessment: `Failed to assess content due to an error: ${detailMessage}`,
            detailedAnalysis: {
                perplexityIndicator: 'medium',
                perplexityJustification: 'Error during analysis.',
                burstinessIndicator: 'medium',
                burstinessJustification: 'Error during analysis.',
                patternAnalysis: 'Error during analysis.',
                identifiedPatterns: [],
                stylisticObservations: 'Error during analysis.'
            },
            suggestionsForImprovement: ['Review content manually due to an error in AI analysis.'],
        };
    }
  }
);

    