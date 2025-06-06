// Summarizes a meeting transcript to provide key points, action items, and detected languages.

'use server';

/**
 * @fileOverview Summarizes a meeting transcript to provide key points, action items, and detected languages.
 *
 * - summarizeMeetingTranscript - A function that summarizes the meeting transcript.
 * - SummarizeMeetingTranscriptInput - The input type for the summarizeMeetingTranscript function.
 * - SummarizeMeetingTranscriptOutput - The return type for the summarizeMeetingTranscript function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SummarizeMeetingTranscriptInputSchema = z.object({
  transcript: z.string().describe('The meeting transcript to summarize.'),
  languageHint: z
    .enum(['en-US', 'hi-IN', 'ta-IN'])
    .describe('The primary language of the transcript.'),
});
export type SummarizeMeetingTranscriptInput = z.infer<
  typeof SummarizeMeetingTranscriptInputSchema
>;

const SummarizeMeetingTranscriptOutputSchema = z.object({
  minutesOfMeeting: z.string().describe('A summary of the meeting minutes.'),
  actionItems: z
    .array(
      z.object({
        item: z.string().describe('The action item.'),
        assignedTo: z.string().describe('The person assigned to the action item.'),
        dueDatePlaceholder: z.string().describe('The due date for the action item.'),
      })
    )
    .describe('A list of action items extracted from the transcript.'),
  detectedLanguages: z
    .array(z.string())
    .describe('A list of languages detected in the transcript.'),
});
export type SummarizeMeetingTranscriptOutput = z.infer<
  typeof SummarizeMeetingTranscriptOutputSchema
>;

export async function summarizeMeetingTranscript(
  input: SummarizeMeetingTranscriptInput
): Promise<SummarizeMeetingTranscriptOutput> {
  return summarizeMeetingTranscriptFlow(input);
}

const prompt = ai.definePrompt({
  name: 'summarizeMeetingTranscriptPrompt',
  input: {schema: SummarizeMeetingTranscriptInputSchema},
  output: {schema: SummarizeMeetingTranscriptOutputSchema},
  prompt: `You are an AI assistant specializing in summarizing meeting transcripts and extracting action items.

  Given the following meeting transcript, generate a concise summary of the meeting minutes, extract a list of action items with assigned individuals and due dates (if mentioned), and identify the languages spoken in the transcript.

  Transcript: {{{transcript}}}

  Instructions:
  1.  Minutes of Meeting (MOM) Summary: Provide a clear and concise summary of the key topics discussed and decisions made during the meeting.
  2.  Action Items: Extract all action items from the transcript. For each action item, identify the responsible person and the due date (if specified). If the due date is not specified, use a placeholder like 'TBD'.
  3.  Detected Languages: Identify all languages spoken in the transcript.  Even if the output is in English, list the languages that appear in the transcript.

  Ensure that the output is well-formatted and easy to understand.

  Output the response in JSON format.
  `,
});

const summarizeMeetingTranscriptFlow = ai.defineFlow(
  {
    name: 'summarizeMeetingTranscriptFlow',
    inputSchema: SummarizeMeetingTranscriptInputSchema,
    outputSchema: SummarizeMeetingTranscriptOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
