'use server';

/**
 * Runs generate → humanize → analyze in a single server invocation.
 * Avoids Vercel timeout issues from three separate server-action round trips.
 */

import { ensureGeminiConfigured } from '@/ai/genkit';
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

    if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
      throw new Error(
        humanizationResult.error || 'The AI did not return any content after humanization.'
      );
    }

    const humanizedContent = humanizationResult.humanizedHtmlContent;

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
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (/timed out|timeout|504|FUNCTION_INVOCATION_TIMEOUT/i.test(message)) {
      throw new Error(
        'Blog generation timed out on the server. Try a lower word count, or upgrade your Vercel plan for longer function timeouts.'
      );
    }
    throw error instanceof Error ? error : new Error(message);
  }
}
