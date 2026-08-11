
import { config } from 'dotenv';
config(); // Load environment variables at the very start

import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  // This log will be crucial for debugging on the server.
  console.error("CRITICAL_ERROR: GEMINI_API_KEY is not defined in the environment. Genkit's GoogleAI plugin will likely fail. Ensure this environment variable is set in your App Hosting backend configuration.");
}

const geminiModel = process.env.GEMINI_MODEL ?? 'gemini-3.1-pro-preview';

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: apiKey,
      // Register newer models not in Genkit's built-in list (e.g. gemini-3.1-pro-preview)
      models: [geminiModel],
    })
  ],
  model: `googleai/${geminiModel}`,
});
