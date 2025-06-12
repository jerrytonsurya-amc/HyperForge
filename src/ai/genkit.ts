
import { config } from 'dotenv';
config(); // Load environment variables at the very start

import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

// Ensure the API key is being loaded. If this logs undefined, dotenv isn't working as expected in this context.
// console.log('GOOGLE_API_KEY in genkit.ts:', process.env.GOOGLE_API_KEY);

export const ai = genkit({
  plugins: [
    googleAI({ apiKey: process.env.GOOGLE_API_KEY }) // Explicitly pass the API key
  ],
  model: 'googleai/gemini-1.5-flash-latest', // Changed to a stable text model
});

