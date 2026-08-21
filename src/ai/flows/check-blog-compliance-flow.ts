
'use server';
/**
 * @fileOverview An AI agent for checking blog content against compliance guidelines.
 *
 * - checkBlogCompliance - A function that handles the compliance check.
 * - CheckBlogComplianceInput - The input type for the checkBlogCompliance function.
 * - CheckBlogComplianceOutput - The return type for the checkBlogCompliance function.
 * - FlaggedComplianceSection - Describes a section of the blog flagged for compliance issues.
 */

import {ai}from '@/ai/genkit';
import { runWithAiRetry } from '@/ai/resilience';
import {z}from 'genkit';

const CheckBlogComplianceInputSchema = z.object({
  blogHtmlContent: z.string().describe('The HTML content of the blog post to check.'),
  complianceDocumentText: z.string().describe('The plain text content of the compliance guidelines document (do\'s and don\'ts).'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
});
export type CheckBlogComplianceInput = z.infer<typeof CheckBlogComplianceInputSchema>;

const FlaggedComplianceSectionSchema = z.object({
  sectionIdentifier: z.string().describe('A brief quote or description of the blog section with the issue (e.g., "Paragraph starting with \'Our product is the best\'..." or "Image alt text for image X").'),
  issueDescription: z.string().describe('A clear description of the compliance issue found in this section.'),
  suggestionForCorrection: z.string().optional().describe('A specific suggestion on how to correct the issue to meet compliance.'),
  ruleViolated: z.string().optional().describe('The specific rule or guideline from the compliance document that was violated, if identifiable. Should be as precise as possible, including accurate section/rule numbers if present in the compliance document.'),
  citationVerificationNotes: z.string().optional().describe('AI notes on verifying the cited rule against the provided compliance document. E.g., "Rule 3.2.a correctly cited and applicable." or "Could not find rule #7 in the document."')
});
export type FlaggedComplianceSection = z.infer<typeof FlaggedComplianceSectionSchema>;

const CheckBlogComplianceOutputSchema = z.object({
  overallComplianceStatus: z.enum(['compliant', 'nonCompliant', 'needsManualReview']).describe("The overall assessment of the blog's compliance. 'compliant' if no major issues, 'nonCompliant' if clear violations, 'needsManualReview' if AI is unsure or finds minor/complex issues requiring human judgment."),
  summaryOfFindings: z.string().describe('A comprehensive summary explaining the compliance status, highlighting key findings, and referencing the compliance document.'),
  flaggedSections: z.array(FlaggedComplianceSectionSchema).optional().describe('An array of specific sections within the blog that have compliance issues. This should be empty if fully compliant.'),
});
export type CheckBlogComplianceOutput = z.infer<typeof CheckBlogComplianceOutputSchema>;

export async function checkBlogCompliance(input: CheckBlogComplianceInput): Promise<CheckBlogComplianceOutput> {
  return checkBlogComplianceFlow(input);
}

const complianceCheckPrompt = ai.definePrompt({
  name: 'checkBlogCompliancePrompt',
  input: {schema: CheckBlogComplianceInputSchema},
  output: {schema: CheckBlogComplianceOutputSchema},
  prompt: `You are an expert AI Compliance Officer. Your task is to meticulously review the provided Blog HTML Content against the given Compliance Document Text.

Blog Title (for context, if provided): {{{blogTitle}}}

Compliance Document Text (Do's and Don'ts, Rules, Guidelines):
--- Start of Compliance Document ---
{{{complianceDocumentText}}}
--- End of Compliance Document ---

Blog HTML Content to Review:
--- Start of Blog HTML ---
{{{blogHtmlContent}}}
--- End of Blog HTML ---

Review Instructions:
1.  **Thoroughly Analyze**: Compare the Blog HTML Content against every rule and guideline in the Compliance Document Text.
2.  **Identify Issues**: Pinpoint any sections, phrases, claims, or omissions in the blog that violate the compliance guidelines. Pay attention to accuracy, legal requirements, brand voice, disclaimers, prohibited content, etc., as specified in the compliance document.
3.  **Determine Overall Status**:
    *   If the blog fully adheres to all guidelines, set 'overallComplianceStatus' to 'compliant'.
    *   If there are clear, unambiguous violations, set 'overallComplianceStatus' to 'nonCompliant'.
    *   If the AI is uncertain, if issues are minor but numerous, or if human judgment is strongly recommended for nuanced points, set 'overallComplianceStatus' to 'needsManualReview'.
4.  **Provide a Summary**: In 'summaryOfFindings', explain your overall status. If non-compliant or needs review, detail the main reasons and refer to specific rules from the compliance document if possible.
5.  **Flag Specific Sections (if issues exist)**: For each identified issue, populate the 'flaggedSections' array.
    *   'sectionIdentifier': Provide a way to locate the issue (e.g., quote the problematic text, describe the section).
    *   'issueDescription': Clearly state what the compliance problem is.
    *   'suggestionForCorrection': Offer a concrete suggestion to fix it.
    *   **'ruleViolated'**: This is a critical field. State the specific rule or guideline from the Compliance Document Text that was violated. If the compliance document uses numbered sections or rules (e.g., 'Section 3.2.a', 'Guideline #7'), and you are citing one, ensure this number accurately corresponds to the relevant part of the Compliance Document Text related to the identified issue. If no specific number applies, clearly describe the violated principle or guideline. Prioritize accuracy here.
    *   **'citationVerificationNotes'**: Add brief notes here about your attempt to verify the 'ruleViolated' against the provided Compliance Document Text. For example: "Rule 3.2.a confirmed in section X of the document.", "Guideline #7 corresponds to 'Prohibited Claims'.", or "Could not find a specific rule numbered Y; issue relates to general principle Z.". This helps humans verify your work.

Output the results strictly in the specified JSON format. Ensure 'flaggedSections' is an empty array if 'overallComplianceStatus' is 'compliant'.
`,
});

const checkBlogComplianceFlow = ai.defineFlow(
  {
    name: 'checkBlogComplianceFlow',
    inputSchema: CheckBlogComplianceInputSchema,
    outputSchema: CheckBlogComplianceOutputSchema,
  },
  async (input) => {
    try {
      const response = await runWithAiRetry('checkBlogComplianceFlow', ({ model }) =>
        complianceCheckPrompt(input, { model })
      );
      if (!response || !response.output) {
        console.error('checkBlogComplianceFlow: LLM did not return a valid output structure.');
        throw new Error('AI model did not return the expected output for blog compliance check.');
      }
      return {
          ...response.output,
          flaggedSections: response.output.flaggedSections || [],
      };
    } catch (error: any) {
      console.error('Error in checkBlogComplianceFlow:', error);
      let detailMessage = 'No specific detail available.';
      if (error instanceof Error) {
        detailMessage = error.message;
        if ((error as any).cause) {
          detailMessage += ` | Cause: ${String((error as any).cause)}`;
        }
         if ((error as any).details) {
             detailMessage += ` | Details: ${String((error as any).details)}`;
        } else if (error.cause && typeof error.cause === 'object' && error.cause !== null && 'message' in error.cause) {
             detailMessage += ` | Cause Message: ${String((error.cause as any).message)}`;
        }
      } else if (typeof error === 'string') {
        detailMessage = error;
      } else {
        try {
          detailMessage = JSON.stringify(error);
        } catch (e) {
          detailMessage = 'Failed to stringify error object during error handling.';
        }
      }
      throw new Error(`[checkBlogComplianceFlow] Failed to check blog compliance. Detail: ${detailMessage}`);
    }
  }
);
