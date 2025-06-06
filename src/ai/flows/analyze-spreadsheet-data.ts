'use server';

/**
 * @fileOverview A flow for analyzing data from an uploaded spreadsheet.
 *
 * - analyzeSpreadsheetData - A function that handles the spreadsheet analysis process.
 * - AnalyzeSpreadsheetDataInput - The input type for the analyzeSpreadsheetData function.
 * - AnalyzeSpreadsheetDataOutput - The return type for the analyzeSpreadsheetData function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeSpreadsheetDataInputSchema = z.object({
  spreadsheetData: z
    .string()
    .describe('The spreadsheet data as a string (CSV or similar format).'),
  userQuestion: z
    .string()
    .optional()
    .describe('Optional user question about the data.'),
});
export type AnalyzeSpreadsheetDataInput = z.infer<
  typeof AnalyzeSpreadsheetDataInputSchema
>;

const AnalyzeSpreadsheetDataOutputSchema = z.object({
  dataSummary: z.string().describe('A summary of the data.'),
  keyObservations: z.array(z.string()).describe('Key observations from the data.'),
  suggestedNextSteps: z.array(z.string()).describe('Suggested next steps for analysis.'),
  potentialVisualizations: z
    .array(z.string())
    .describe('Potential visualizations for the data.'),
  responseToUserQuestion: z
    .string()
    .optional()
    .describe('Response to the user question, if provided.'),
});
export type AnalyzeSpreadsheetDataOutput = z.infer<
  typeof AnalyzeSpreadsheetDataOutputSchema
>;

export async function analyzeSpreadsheetData(
  input: AnalyzeSpreadsheetDataInput
): Promise<AnalyzeSpreadsheetDataOutput> {
  return analyzeSpreadsheetDataFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeSpreadsheetDataPrompt',
  input: {schema: AnalyzeSpreadsheetDataInputSchema},
  output: {schema: AnalyzeSpreadsheetDataOutputSchema},
  prompt: `You are an AI assistant specializing in analyzing spreadsheet data.

  Analyze the following spreadsheet data and provide a data summary, key observations, suggested next steps, and potential visualizations.

  Spreadsheet Data:
  {{spreadsheetData}}

  {% if userQuestion %}User Question: {{userQuestion}}{% endif %}

  Output the response as a JSON object with the following keys:
  - dataSummary: A summary of the data.
  - keyObservations: An array of key observations from the data.
  - suggestedNextSteps: An array of suggested next steps for analysis.
  - potentialVisualizations: An array of potential visualizations for the data.
  - responseToUserQuestion: Response to the user question, if provided.

  Ensure that the output is valid JSON.
  `,
});

const analyzeSpreadsheetDataFlow = ai.defineFlow(
  {
    name: 'analyzeSpreadsheetDataFlow',
    inputSchema: AnalyzeSpreadsheetDataInputSchema,
    outputSchema: AnalyzeSpreadsheetDataOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
