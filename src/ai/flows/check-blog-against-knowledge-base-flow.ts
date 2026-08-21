
'use server';
/**
 * @fileOverview An AI agent for checking blog content against a knowledge base.
 *
 * - checkBlogAgainstKnowledgeBase - A function that handles the compliance check.
 * - CheckBlogAgainstKnowledgeBaseInput - The input type.
 * - CheckBlogAgainstKnowledgeBaseOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import { z } from 'zod';

const CheckBlogAgainstKnowledgeBaseInputSchema = z.object({
  blogHtmlContent: z.string().describe('The HTML content of the blog post to check.'),
  knowledgeBaseContent: z.string().describe('The plain text content of the knowledge base document to use as the source of truth.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
});
export type CheckBlogAgainstKnowledgeBaseInput = z.infer<typeof CheckBlogAgainstKnowledgeBaseInputSchema>;

const CheckBlogAgainstKnowledgeBaseOutputSchema = z.object({
  isCompliant: z.boolean().describe("Overall assessment of whether the blog post aligns with the knowledge base. True if no issues are found."),
  summaryOfFindings: z.string().describe('A brief summary explaining the findings. If non-compliant, explain why.'),
  flaggedSentences: z.array(z.string()).describe('An array of exact sentence strings from the blog post that contradict or misalign with the knowledge base. This should be empty if fully compliant.'),
});
export type CheckBlogAgainstKnowledgeBaseOutput = z.infer<typeof CheckBlogAgainstKnowledgeBaseOutputSchema>;

export async function checkBlogAgainstKnowledgeBase(input: CheckBlogAgainstKnowledgeBaseInput): Promise<CheckBlogAgainstKnowledgeBaseOutput> {
  return checkBlogAgainstKnowledgeBaseFlow(input);
}

const complianceCheckPrompt = ai.definePrompt({
  name: 'checkBlogAgainstKnowledgeBasePrompt',
  input: { schema: CheckBlogAgainstKnowledgeBaseInputSchema },
  output: { schema: CheckBlogAgainstKnowledgeBaseOutputSchema },
  prompt: `You are a meticulous fact-checker and compliance officer. Your primary task is to review the provided 'Blog Content' and verify its claims and information against the 'Knowledge Base Content', which is the absolute source of truth.

**Source of Truth: Knowledge Base Content:**
---
{{{knowledgeBaseContent}}}
---

**Content to Review: Blog Content:**
---
{{{blogHtmlContent}}}
---

**Your Task:**
1.  Read through the 'Blog Content' sentence by sentence.
2.  For each sentence, verify if the information is accurate and aligns with the 'Knowledge Base Content'.
3.  Identify every sentence in the 'Blog Content' that directly contradicts, misrepresents, or states information not supported by the 'Knowledge Base Content'.
4.  **Crucially**, you must return an array called 'flaggedSentences' containing the **exact, verbatim sentences** from the 'Blog Content' that you identified as incorrect. Do not paraphrase or alter them.
5.  If you find one or more incorrect sentences, set 'isCompliant' to 'false'. Otherwise, set it to 'true'.
6.  Provide a short 'summaryOfFindings' that explains your decision. For example: "The blog post makes an incorrect claim about pricing which is not supported by the knowledge base." or "The blog post is fully compliant with the provided knowledge base."

Your output must be in the specified JSON format.
`,
});

const checkBlogAgainstKnowledgeBaseFlow = ai.defineFlow(
  {
    name: 'checkBlogAgainstKnowledgeBaseFlow',
    inputSchema: CheckBlogAgainstKnowledgeBaseInputSchema,
    outputSchema: CheckBlogAgainstKnowledgeBaseOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('checkBlogAgainstKnowledgeBaseFlow', ({ model }) =>
        complianceCheckPrompt(input, { model })
      );
      if (!response || !response.output) {
        throw new Error('AI model did not return the expected output for knowledge base compliance check.');
      }
      return {
          ...response.output,
          flaggedSentences: response.output.flaggedSentences || [],
      };
    } catch (error: any) {
      console.error('Error in checkBlogAgainstKnowledgeBaseFlow:', error);
      throw new Error(`[checkBlogAgainstKnowledgeBaseFlow] Failed to check blog against knowledge base. Detail: ${error.message || 'Unknown error'}`);
    }
  }
);
