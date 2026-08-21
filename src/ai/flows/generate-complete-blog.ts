'use server';

/**
 * Runs generate → humanize → analyze in a single server invocation.
 * Avoids Vercel timeout issues from three separate server-action round trips.
 */

import { ensureGeminiConfigured } from '@/ai/genkit';
import { describeAiFailure } from '@/ai/resilience';
import {
  generateBlogPost,
  type GenerateBlogPostInput,
  type GenerateBlogPostOutput,
} from '@/ai/flows/generate-blog-post';
import {
  advancedHumanizeText,
  type AdvancedHumanizeTextInput,
} from '@/ai/flows/advanced-humanize-flow';
import {
  analyzeBlogMetrics,
  type AnalyzeBlogMetricsInput,
  type AnalyzeBlogMetricsOutput,
} from '@/ai/flows/analyze-blog-metrics-flow';

export type GenerateCompleteBlogInput = GenerateBlogPostInput;

export type GenerateCompleteBlogOutput = {
  generation: GenerateBlogPostOutput & { blogPostContent: string };
  metrics: AnalyzeBlogMetricsOutput;
  warnings: string[];
};

export async function generateCompleteBlog(
  input: GenerateCompleteBlogInput
): Promise<GenerateCompleteBlogOutput> {
  ensureGeminiConfigured();

  try {
    const generationResult = await generateBlogPost(input);

    if (!generationResult?.blogPostContent) {
      throw new Error('AI service returned an invalid response during generation.');
    }

    const humanizeInput: AdvancedHumanizeTextInput = {
      htmlContent: generationResult.blogPostContent,
      blogTitle: input.blogTitle,
      primaryKeyword: input.primaryKeyword,
      secondaryKeyword: input.secondaryKeyword,
      tone: input.tone,
      targetWordCount: input.targetWordCount,
    };
    const humanizationResult = await advancedHumanizeText(humanizeInput);

    // Writing the draft is the expensive step. If humanization fails after its
    // own retries, hand back the draft rather than discarding minutes of work.
    const warnings: string[] = [];
    let humanizedContent = humanizationResult.humanizedHtmlContent;

    if (humanizationResult.error || !humanizedContent) {
      humanizedContent = generationResult.blogPostContent;
      warnings.push(
        `Humanization pass failed, so this draft is the raw generated version. Run Humanize from the AI tools panel to finish it. Reason: ${
          humanizationResult.error || 'The AI did not return any content after humanization.'
        }`
      );
    }

    const metricsInput: AnalyzeBlogMetricsInput = {
      htmlContent: humanizedContent,
      blogTitle: input.blogTitle,
      primaryKeyword: input.primaryKeyword,
      metaTitle: generationResult.metaTitle,
      metaDescription: generationResult.metaDescription,
    };
    const metrics = await analyzeBlogMetrics(metricsInput);

    return {
      generation: {
        ...generationResult,
        blogPostContent: humanizedContent,
      },
      metrics,
      warnings,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (/FUNCTION_INVOCATION_TIMEOUT|\b504\b/i.test(message)) {
      throw new Error(
        'Blog generation timed out on the server. Try a lower word count, or upgrade your Vercel plan for longer function timeouts.'
      );
    }
    throw new Error(describeAiFailure(error, message));
  }
}
