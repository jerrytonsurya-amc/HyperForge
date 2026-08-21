'use server';

/**
 * @fileOverview Blog generation driven by a single free-form prompt.
 *
 * The AI Blog Writer collects title, keywords, tone and word count as separate
 * fields. Here the user just describes what they want, so an interpretation
 * step derives that same brief before handing off to the normal
 * write → humanize → analyze pipeline.
 */

import { ai, ensureGeminiConfigured } from '@/ai/genkit';
import { describeAiFailure, runWithAiRetry } from '@/ai/resilience';
import { z } from 'genkit';
import {
  generateCompleteBlog,
  type GenerateCompleteBlogOutput,
} from '@/ai/flows/generate-complete-blog';

const BlogBriefSchema = z.object({
  blogTitle: z
    .string()
    .describe('An engaging, SEO-friendly blog title that matches what the user asked for.'),
  primaryKeyword: z
    .string()
    .describe('The single most important search keyword for this topic.'),
  secondaryKeyword: z
    .string()
    .describe('A supporting search keyword, distinct from the primary keyword.'),
  tone: z
    .enum([
      'Professional',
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
    .describe('The tone that best fits the request.'),
  targetWordCount: z
    .number()
    .describe('Target length in words. Use the length the user asked for, otherwise 1000.'),
  blogStructure: z
    .string()
    .optional()
    .describe('Optional heading outline (H1/H2/H3), one heading per line, only if the user implied a structure.'),
  interpretation: z
    .string()
    .describe('One short sentence, addressed to the user, describing the article about to be written.'),
});

export type BlogBrief = z.infer<typeof BlogBriefSchema>;

const InterpretPromptInputSchema = z.object({
  prompt: z.string().describe("The user's free-form request."),
  hasKnowledgeBase: z
    .boolean()
    .optional()
    .describe('Whether a knowledge base article will be supplied as a source.'),
});

const MIN_WORD_COUNT = 300;
const MAX_WORD_COUNT = 3000;

const interpretPromptPrompt = ai.definePrompt({
  name: 'interpretBlogPromptPrompt',
  input: { schema: InterpretPromptInputSchema },
  output: { schema: BlogBriefSchema },
  config: { temperature: 0.3 },
  prompt: `You are a content strategist. Turn the user's free-form request into a precise blog brief that a writer can act on immediately.

## THE REQUEST
"{{{prompt}}}"

## RULES
1. **Honour everything stated.** If the request names a length, tone, angle, audience, keyword or set of sections, carry it into the brief exactly. Never contradict an explicit instruction.
2. **Fill gaps sensibly.** Anything the user did not specify is yours to choose. Default to the 'Informative' tone and 1000 words when length is not mentioned.
3. **Length.** Convert phrasings like "short" to 600, "detailed" or "in depth" to 1500, and "long form" to 2000. Keep the value between ${MIN_WORD_COUNT} and ${MAX_WORD_COUNT}.
4. **Keywords.** Derive real search terms a reader would type. The secondary keyword must differ meaningfully from the primary one. Do not invent brand names that are absent from the request.
5. **Title.** Write a specific, publishable title, not a restatement of the prompt. No clickbait, no colons stacked with filler.
6. **Structure.** Only fill 'blogStructure' when the user implied sections or an outline. One heading per line, prefixed with H1/H2/H3. Leave it empty otherwise so the writer can choose the shape.
7. **Audience context.** Assume an Indian readership and British English spelling. Monetary examples belong in Indian Rupees.
{{#if hasKnowledgeBase}}8. **Source material.** A knowledge base article will be supplied as the primary source, so keep the angle close to what that source would plausibly cover.{{/if}}

## INTERPRETATION
Write 'interpretation' as one sentence in plain language telling the user what you are about to write, mentioning the angle and the length. For example: "Writing a 1200 word professional guide to the 9:16 candle strategy for Indian options traders."
`,
});

const interpretPromptFlow = ai.defineFlow(
  {
    name: 'interpretBlogPromptFlow',
    inputSchema: InterpretPromptInputSchema,
    outputSchema: BlogBriefSchema,
  },
  async (input) => {
    const response = await runWithAiRetry('interpretBlogPromptFlow', ({ model }) =>
      interpretPromptPrompt(input, { model })
    );
    if (!response?.output?.blogTitle?.trim()) {
      throw new Error('AI model did not return a usable blog brief for this prompt.');
    }
    return response.output;
  }
);

const GenerateBlogFromPromptInputSchema = z.object({
  userId: z.string(),
  prompt: z.string().min(3, 'Describe the blog you want in a few words.'),
  knowledgeBaseContent: z.string().optional(),
});

export type GenerateBlogFromPromptInput = z.infer<typeof GenerateBlogFromPromptInputSchema>;

export type GenerateBlogFromPromptOutput = GenerateCompleteBlogOutput & {
  brief: BlogBrief;
};

export async function generateBlogFromPrompt(
  input: GenerateBlogFromPromptInput
): Promise<GenerateBlogFromPromptOutput> {
  ensureGeminiConfigured();
  const parsed = GenerateBlogFromPromptInputSchema.parse(input);

  try {
    const brief = await interpretPromptFlow({
      prompt: parsed.prompt,
      hasKnowledgeBase: Boolean(parsed.knowledgeBaseContent?.trim()),
    });

    const targetWordCount = Math.min(
      MAX_WORD_COUNT,
      Math.max(MIN_WORD_COUNT, Math.round(brief.targetWordCount || 1000))
    );

    const result = await generateCompleteBlog({
      userId: parsed.userId,
      blogTitle: brief.blogTitle,
      primaryKeyword: brief.primaryKeyword,
      secondaryKeyword: brief.secondaryKeyword,
      tone: brief.tone,
      targetWordCount,
      knowledgeBaseFileContent: parsed.knowledgeBaseContent,
      blogStructure: brief.blogStructure?.trim() || undefined,
    });

    return { ...result, brief: { ...brief, targetWordCount } };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[generateBlogFromPrompt] Failed:', error);
    throw new Error(describeAiFailure(error, message));
  }
}
