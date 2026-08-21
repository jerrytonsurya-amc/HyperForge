
'use server';
/**
 * @fileOverview An AI agent for a comprehensive analysis of a blog post across multiple metrics.
 * - analyzeBlogMetrics - A function that handles the blog analysis.
 * - AnalyzeBlogMetricsInput - The input type.
 * - AnalyzeBlogMetricsOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const AnalyzeBlogMetricsInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content of the blog post.'),
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword for SEO.'),
  metaTitle: z.string().describe('The meta title of the blog post.'),
  metaDescription: z.string().describe('The meta description of the blog post.'),
});
export type AnalyzeBlogMetricsInput = z.infer<typeof AnalyzeBlogMetricsInputSchema>;

const MetricSchema = z.object({
    score: z.number().min(0).max(100).describe('The numeric score (0-100) for the metric.'),
    justification: z.string().describe('A detailed justification for the score.'),
    positive_points: z.array(z.string()).optional().describe('Specific examples or quotes from the text that contributed positively to the score.'),
    points_for_improvement: z.array(z.string()).optional().describe('Specific examples, quotes, or actionable advice on parts of the text that could be improved.'),
});

const AnalyzeBlogMetricsOutputSchema = z.object({
  informationGain: MetricSchema.describe('Assessment of originality and value beyond common knowledge.'),
  contentOverlap: MetricSchema.describe('Assessment of content duplication against common sources. 100 means no overlap, 0 means high overlap.'),
  readiness: MetricSchema.describe('Assessment of publish-readiness based on clarity, structure, and completeness.'),
  aiScore: MetricSchema.describe('Likelihood of the content being AI-generated vs. human-written. 100 means high likelihood of being AI.'),
  generativeEngineOptimization: MetricSchema.describe('How well-structured the content is for consumption by other AI engines.'),
  seoScore: MetricSchema.describe('Evaluation of on-page SEO effectiveness.'),
  overallSummary: z.string().describe('A brief, high-level summary of the overall analysis.'),
  keyRecommendations: z.array(z.string()).describe('A list of the top 3-5 most impactful recommendations for improvement.'),
});
export type AnalyzeBlogMetricsOutput = z.infer<typeof AnalyzeBlogMetricsOutputSchema>;

export async function analyzeBlogMetrics(input: AnalyzeBlogMetricsInput): Promise<AnalyzeBlogMetricsOutput> {
  return analyzeBlogMetricsFlow(input);
}

const analyzeBlogMetricsPrompt = ai.definePrompt({
  name: 'analyzeBlogMetricsPrompt',
  input: { schema: AnalyzeBlogMetricsInputSchema },
  output: { schema: AnalyzeBlogMetricsOutputSchema },
  config: { temperature: 0.2 },
  prompt: `You are a panel of expert digital content analysts. Your task is to perform a comprehensive evaluation of the provided blog post across six critical metrics. For each metric, provide a score from 0 to 100, a justification, and specific examples from the text.

  **Blog Post Details:**
  - Title: {{{blogTitle}}}
  - Primary Keyword: {{{primaryKeyword}}}
  - Meta Title: {{{metaTitle}}}
  - Meta Description: {{{metaDescription}}}
  - HTML Content:
  <content>
  {{{htmlContent}}}
  </content>

  **Evaluation Metrics & Instructions:**

  1.  **Information Gain Score (0-100):**
      - **Assess:** How much new, valuable, and unique information does this article provide compared to what is commonly available on this topic?
      - **Criteria:** Score higher for novelty, depth of insight, original analysis, and inclusion of data or perspectives not found in typical articles. Score lower for rehashing common knowledge.
      - **Justification:** Explain why the score was given.
      - **Positive Points:** List specific quotes or sentences that represent unique, valuable insights.
      - **Points for Improvement:** List examples of sentences or topics that are common knowledge and could be replaced with more original content.

  2.  **Content Overlap Score (0-100):**
      - **Assess:** How original is the phrasing and sentence structure? This is a score of originality.
      - **Criteria:** Based on your training data, estimate the likelihood that sentences or segments are copied from common sources. Score 100 for completely original, 0 for heavily copied/unoriginal.
      - **Justification:** Explain the score. Note that this is an estimation and not a live web search.
      - **Points for Improvement:** List specific sentences or phrases that appear to be unoriginal or very common.

  3.  **Readiness Score (0-100):**
      - **Assess:** Is this blog post ready to be published right now?
      - **Criteria:** Evaluate clarity, grammatical correctness, structural flow, consistent tone, formatting (headings, lists), and overall completeness. A high score means it needs no edits.
      - **Justification:** Explain your reasoning.
      - **Points for Improvement:** List any specific grammatical errors, awkward phrases, or structural issues you found.

  4.  **AI Score (0-100):** (Likelihood of being AI-generated)
      - **Assess:** How likely is this content to be flagged as AI-generated?
      - **Criteria:** Analyze perplexity (predictability) and burstiness (sentence structure variation). Score higher for predictable text, uniform sentence lengths, and common AI-like phrases. Score lower for a natural, varied, and human-like voice.
      - **Justification:** Explain the linguistic characteristics that led to your score.
      - **Points for Improvement:** List specific sentences or phrases that exhibit AI-like patterns (e.g., "In conclusion," "delve into", uniform sentence structure).

  5.  **Generative Engine Optimization Score (0-100):**
      - **Assess:** How easily can other AI models (like Gemini, ChatGPT) understand, summarize, and reuse this content?
      - **Criteria:** Score higher for clear, logical structure (H1, H2, etc.), concise sentences, unambiguous language, well-defined sections, and factual accuracy. Score lower for overly creative or abstract language that could be misinterpreted by a machine.
      - **Justification:** Explain how the structure and language support or hinder machine readability.
      - **Positive Points:** List examples of well-structured or clearly-worded sentences.
      - **Points for Improvement:** List examples of ambiguous phrases or poorly structured sections.

  6.  **SEO Optimization Score (0-100):**
      - **Assess:** How well is this post optimized for search engines for its primary keyword?
      - **Criteria:** Evaluate the placement and density of the primary keyword in the title, meta tags, headings, and body. Assess semantic relevance and how well it answers user search intent.
      - **Justification:** Provide specific feedback on keyword usage and structural SEO.
      - **Positive Points:** Quote examples where the keyword is used well.
      - **Points for Improvement:** List specific suggestions for better keyword placement or heading structure.

  **Final Output:**
  After evaluating all six metrics, provide a concise \`overallSummary\` and a list of the most important \`keyRecommendations\` for improvement. Your entire output must strictly follow the JSON schema.`,
});

const analyzeBlogMetricsFlow = ai.defineFlow(
  {
    name: 'analyzeBlogMetricsFlow',
    inputSchema: AnalyzeBlogMetricsInputSchema,
    outputSchema: AnalyzeBlogMetricsOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('analyzeBlogMetricsFlow', ({ model }) =>
        analyzeBlogMetricsPrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return a valid analysis output.');
      }
      return response.output;
    } catch (error: any) {
      console.error('Error in analyzeBlogMetricsFlow:', error);
      throw new Error(`[analyzeBlogMetricsFlow] Failed to analyze blog metrics. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
