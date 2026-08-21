import { FALLBACK_MODEL_REFS } from '@/ai/genkit';

/**
 * Google's Gemini endpoints return 503 "high demand" / 429 rate-limit responses
 * independently of billing tier, so every model call needs to survive a few of
 * them before it gives up.
 */

const RETRYABLE_STATUS = new Set([408, 409, 425, 429, 500, 502, 503, 504]);

const TRANSIENT_TEXT =
  /service unavailable|temporarily unavailable|overloaded|high demand|rate limit|too many requests|resource has been exhausted|internal error|internal server error|deadline exceeded|timed out|econnreset|etimedout|socket hang up|fetch failed|network error|\[(408|429|500|502|503|504)\s/i;

const MAX_PRIMARY_ATTEMPTS = 2;
const BASE_BACKOFF_MS = 900;
const MAX_BACKOFF_MS = 6000;

function extractStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as Record<string, unknown>;
  for (const key of ['status', 'statusCode', 'code', 'httpStatus']) {
    const value = candidate[key];
    if (typeof value === 'number') return value;
    if (typeof value === 'string' && /^\d{3}$/.test(value)) return Number(value);
  }
  return extractStatus(candidate.cause);
}

function collectMessages(error: unknown, depth = 0): string {
  if (!error || depth > 3) return '';
  if (typeof error === 'string') return error;
  if (typeof error !== 'object') return String(error);
  const candidate = error as Record<string, unknown>;
  const parts = [candidate.message, candidate.statusText, candidate.details]
    .filter((part): part is string => typeof part === 'string');
  return [...parts, collectMessages(candidate.cause, depth + 1)].join(' | ');
}

export function isTransientAiError(error: unknown): boolean {
  const status = extractStatus(error);
  if (status !== undefined && RETRYABLE_STATUS.has(status)) return true;
  return TRANSIENT_TEXT.test(collectMessages(error));
}

/**
 * Turns a raw Gemini transport error into something a writer can act on.
 */
export function describeAiFailure(error: unknown, fallbackMessage: string): string {
  const message = collectMessages(error);
  if (/overloaded|high demand|service unavailable|\[503\s/i.test(message)) {
    return "Google's Gemini servers are overloaded right now. We retried automatically and it kept failing. Wait a minute and try again.";
  }
  if (/rate limit|too many requests|resource has been exhausted|\[429\s/i.test(message)) {
    return 'Gemini rate limit hit. Wait a moment before generating again, or slow down concurrent generations.';
  }
  if (/api key|permission|unauthenticated|\[40[13]\s/i.test(message)) {
    return 'Gemini rejected the API key. Check GEMINI_API_KEY in your environment variables.';
  }
  return fallbackMessage;
}

function backoffMs(attemptIndex: number): number {
  const exponential = Math.min(BASE_BACKOFF_MS * 2 ** attemptIndex, MAX_BACKOFF_MS);
  return Math.round(exponential * (0.7 + Math.random() * 0.6));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Runs a model call, retrying transient failures on the primary model and then
 * on any configured fallback models.
 *
 * `model` is undefined for primary attempts so the call uses the Genkit default.
 */
export async function runWithAiRetry<T>(
  label: string,
  run: (ctx: { model?: string; attempt: number }) => Promise<T>
): Promise<T> {
  const plan: (string | undefined)[] = [
    ...Array<undefined>(MAX_PRIMARY_ATTEMPTS).fill(undefined),
    ...FALLBACK_MODEL_REFS,
  ];

  let firstTransientError: unknown;

  for (let index = 0; index < plan.length; index += 1) {
    const model = plan[index];
    try {
      if (index > 0) {
        console.warn(
          `[${label}] attempt ${index + 1}/${plan.length}${
            model ? ` on fallback model ${model}` : ' on primary model'
          }`
        );
      }
      return await run({ model, attempt: index + 1 });
    } catch (error) {
      if (!isTransientAiError(error)) {
        // A fallback model may not be enabled for this API key at all. Report
        // the overload that started this instead of the fallback's own error.
        if (model && firstTransientError) throw firstTransientError;
        throw error;
      }
      firstTransientError ??= error;
      if (index < plan.length - 1) {
        await sleep(backoffMs(index));
      }
    }
  }

  throw firstTransientError;
}
