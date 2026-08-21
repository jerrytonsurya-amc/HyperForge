
import { config } from 'dotenv';
if (process.env.NODE_ENV !== 'production') {
  config();
}

import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

const apiKey = process.env.GEMINI_API_KEY;

export function ensureGeminiConfigured(): void {
  if (!apiKey?.trim()) {
    throw new Error(
      'Gemini API key is not configured on the server. Add GEMINI_API_KEY to your Vercel project environment variables (Settings → Environment Variables), then redeploy.'
    );
  }
}

if (!apiKey) {
  console.error(
    "CRITICAL_ERROR: GEMINI_API_KEY is not defined. Genkit calls will fail until this is set in Vercel/App Hosting environment variables."
  );
}

const geminiModel = process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite';

// Used when the primary model returns capacity errors (503 "high demand"), which
// happen per-model and are unrelated to billing tier or account balance.
const fallbackModels = (
  process.env.GEMINI_FALLBACK_MODELS ?? 'gemini-3.1-flash,gemini-2.5-flash'
)
  .split(',')
  .map((name) => name.trim())
  .filter((name) => name.length > 0 && name !== geminiModel);

export const PRIMARY_MODEL_REF = `googleai/${geminiModel}`;
export const FALLBACK_MODEL_REFS = fallbackModels.map((name) => `googleai/${name}`);

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: apiKey,
      // Register newer models not in Genkit's built-in list (e.g. gemini-3.1-flash-lite)
      models: [geminiModel, ...fallbackModels],
    })
  ],
  model: PRIMARY_MODEL_REF,
});
