'use server';

/**
 * @fileOverview Generates an SMS message for SMS marketing campaigns.
 *
 * - generateSms - A function that generates an SMS message.
 * - GenerateSmsInput - The input type for the generateSms function.
 * - GenerateSmsOutput - The return type for the generateSms function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateSmsInputSchema = z.object({
  productDescription: z
    .string()
    .describe('Description of the product or service.'),
  targetAudience: z.string().describe('The target audience for the SMS campaign.'),
  targetCTRGoal: z
    .number()
    .optional()
    .describe('The target click-through rate goal (optional).'),
  primaryGoal: z.string().describe('The primary goal of the SMS message.'),
  additionalPrompt: z.string().optional().describe('Additional prompt or instructions.'),
});
export type GenerateSmsInput = z.infer<typeof GenerateSmsInputSchema>;

const GenerateSmsOutputSchema = z.object({
  smsMessage: z
    .string()
    .max(140)
    .describe('Generated SMS message (under 140 characters).'),
});
export type GenerateSmsOutput = z.infer<typeof GenerateSmsOutputSchema>;

export async function generateSms(input: GenerateSmsInput): Promise<GenerateSmsOutput> {
  return generateSmsFlow(input);
}

const generateSmsPrompt = ai.definePrompt({
  name: 'generateSmsPrompt',
  input: {schema: GenerateSmsInputSchema},
  output: {schema: GenerateSmsOutputSchema},
  prompt: `You are an expert SMS marketing copywriter. Generate a concise and effective SMS message based on the following information.  The SMS message must be strictly under 140 characters.

Product/Service Description: {{{productDescription}}}
Target Audience: {{{targetAudience}}}
Target CTR Goal: {{{targetCTRGoal}}}
Primary Goal: {{{primaryGoal}}}
Additional Prompt: {{{additionalPrompt}}}

SMS Message:`, // Ensure the output is named 'smsMessage'
});

const generateSmsFlow = ai.defineFlow(
  {
    name: 'generateSmsFlow',
    inputSchema: GenerateSmsInputSchema,
    outputSchema: GenerateSmsOutputSchema,
  },
  async input => {
    const {output} = await generateSmsPrompt(input);
    return output!;
  }
);
