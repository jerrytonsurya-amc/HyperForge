
'use server';
/**
 * @fileOverview An AI agent for humanizing text using an external API.
 *
 * - externalHumanizeText - A function that handles the text humanization process.
 * - ExternalHumanizeTextInput - The input type for the externalHumanizeText function.
 * - ExternalHumanizeTextOutput - The return type for the externalHumanizeText function.
 */

import { z } from 'genkit'; // Using genkit's re-export of zod for consistency

const apiKey = process.env.HUMANIZE_IT_API_KEY;
const apiEndpoint = process.env.HUMANIZE_IT_API_ENDPOINT;

if (!apiKey || !apiEndpoint) {
  const message = `External Humanize API credentials missing. HUMANIZE_IT_API_KEY: ${apiKey ? 'Set' : 'MISSING'}, HUMANIZE_IT_API_ENDPOINT: ${apiEndpoint ? 'Set' : 'MISSING'}`;
  console.error(`[externalHumanizeTextFlow] CRITICAL_CONFIG_ERROR: ${message}`);
  // The flow itself will handle the error during execution if config is missing.
}

export const ExternalHumanizeTextInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content to humanize.'),
  blogTitle: z.string().optional().describe('The title of the blog post, for context.'),
  tone: z
    .enum([
      'Informative',
      'Casual',
      'Formal',
      'Humorous',
      'Persuasive',
      'Technical',
      'Storytelling',
      'Academic',
      'Empathetic',
    ])
    .optional()
    .describe('The desired tone of the humanized text (if supported by external API).'),
});
export type ExternalHumanizeTextInput = z.infer<typeof ExternalHumanizeTextInputSchema>;

export const ExternalHumanizeTextOutputSchema = z.object({
  humanizedHtmlContent: z.string().describe('The humanized HTML content from the external API.'),
  error: z.string().optional().describe('Error message if the humanization failed.'),
});
export type ExternalHumanizeTextOutput = z.infer<typeof ExternalHumanizeTextOutputSchema>;

export async function externalHumanizeText(
  input: ExternalHumanizeTextInput
): Promise<ExternalHumanizeTextOutput> {
  if (!apiKey || !apiEndpoint) {
    const errorMsg = 'External Humanize API is not configured. API Key or Endpoint is missing in .env file.';
    console.error(`[externalHumanizeTextFlow] Execution Error: ${errorMsg}`);
    // Return original content with error, so the UI can still function and show an error.
    return { humanizedHtmlContent: input.htmlContent, error: errorMsg };
  }

  try {
    const payload: Record<string, any> = {
      text_to_humanize: input.htmlContent, // Assuming API expects this key
    };
    // Add optional parameters if the API supports them
    if (input.blogTitle) payload.context_title = input.blogTitle;
    if (input.tone) payload.desired_tone = input.tone;

    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let errorBodyText = 'Could not retrieve error body from API.';
      try {
        errorBodyText = await response.text();
      } catch (e) {
        // ignore, use default errorBodyText
      }
      const errorMsg = `External Humanize API request failed: ${response.status} ${response.statusText}. Details: ${errorBodyText}`;
      console.error(`[externalHumanizeTextFlow] API Error: ${errorMsg}`);
      return { humanizedHtmlContent: input.htmlContent, error: errorMsg };
    }

    const result = await response.json();

    // IMPORTANT: Adjust `result.humanized_text` based on the actual key in the API's JSON response
    if (result && typeof result.humanized_text === 'string') {
      return { humanizedHtmlContent: result.humanized_text };
    } else {
      const errorMsg = 'External Humanize API returned an unexpected response format. Expected { humanized_text: "..." }.';
      console.error(`[externalHumanizeTextFlow] API Response Format Error: ${errorMsg}`, result);
      return { humanizedHtmlContent: input.htmlContent, error: errorMsg };
    }
  } catch (error: any) {
    console.error('[externalHumanizeTextFlow] Unexpected error during API call:', error);
    let detailMessage = 'An unexpected error occurred while trying to humanize content with the external API.';
    if (error instanceof Error) {
        detailMessage = error.message;
    }
    return { humanizedHtmlContent: input.htmlContent, error: detailMessage };
  }
}
