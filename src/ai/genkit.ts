
import { config } from 'dotenv';
config(); // Load environment variables at the very start

import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  // This log will be crucial for debugging on the server.
  console.error("CRITICAL_ERROR: GEMINI_API_KEY is not defined in the environment. Genkit's GoogleAI plugin will likely fail. Ensure this environment variable is set in your App Hosting backend configuration.");
}

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: apiKey,
      apiVersion: 'v1beta', // Ensure v1beta for newer/specific models like 2.0-flash
    })
  ],
  model: 'googleai/gemini-2.0-flash', // User specified model
});
