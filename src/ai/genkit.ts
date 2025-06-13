
import { config } from 'dotenv';
config(); // Load environment variables at the very start

import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

const apiKey = process.env.GOOGLE_API_KEY;

if (!apiKey) {
  // This log will be crucial for debugging on the server.
  console.error("CRITICAL_ERROR: GOOGLE_API_KEY is not defined in the environment. Genkit's GoogleAI plugin will likely fail. Ensure this environment variable is set in your App Hosting backend configuration.");
}

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: apiKey,
      apiVersion: 'v1', // Explicitly set to v1 as requested
    })
  ],
  model: 'googleai/gemini-pro', // Use the generic 'gemini-pro' model, compatible with v1
});
