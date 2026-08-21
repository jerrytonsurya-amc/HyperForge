'use server';

/**
 * Standalone humanization: wrap plain text as HTML, then run the
 * existing humanization algorithm while keeping structure intact.
 */

import { z } from 'zod';
import {
  advancedHumanizeText,
  type AdvancedHumanizeTextInput,
} from '@/ai/flows/advanced-humanize-flow';

const HumanizeStandaloneInputSchema = z.object({
  content: z.string().min(1, 'Paste some text to humanize.'),
  tone: z
    .enum([
      'Professional',
      'Conversational',
      'Informative',
      'Casual',
      'Formal',
      'Humorous',
      'Persuasive',
      'Technical',
      'Academic',
      'Empathetic',
      'Storytelling',
    ])
    .optional(),
});

export type HumanizeStandaloneInput = z.infer<typeof HumanizeStandaloneInputSchema>;

export type HumanizeStandaloneOutput = {
  humanizedHtml: string;
  humanizedPlainText: string;
  wordCountBefore: number;
  wordCountAfter: number;
  unavoidableTriggers?: string[];
};

function looksLikeHtml(value: string): boolean {
  return /<[a-zA-Z][\s\S]*>/.test(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function wrapAsHtmlPreservingFormatting(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (looksLikeHtml(trimmed)) return trimmed;

  return trimmed
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split('\n').map(escapeHtml).join('<br>');
      return `<p>${lines}</p>`;
    })
    .join('\n');
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>/gi, '\n')
    .replace(/<\/(ul|ol|table)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function countVisibleWords(htmlOrText: string): number {
  const text = htmlToPlainText(htmlOrText).replace(/\s+/g, ' ').trim();
  if (!text) return 0;
  return text.split(' ').length;
}

export async function humanizeStandaloneText(
  input: HumanizeStandaloneInput
): Promise<HumanizeStandaloneOutput> {
  const parsed = HumanizeStandaloneInputSchema.parse(input);
  const htmlContent = wrapAsHtmlPreservingFormatting(parsed.content);
  const wordCountBefore = countVisibleWords(htmlContent);

  if (wordCountBefore < 5) {
    throw new Error('Please enter a bit more text so the humanizer has enough to work with.');
  }

  const humanizeInput: AdvancedHumanizeTextInput = {
    htmlContent,
    tone: parsed.tone,
    targetWordCount: wordCountBefore,
  };

  const result = await advancedHumanizeText(humanizeInput);

  if (result.error || !result.humanizedHtmlContent) {
    throw new Error(result.error || 'The humanizer did not return any content.');
  }

  return {
    humanizedHtml: result.humanizedHtmlContent,
    humanizedPlainText: htmlToPlainText(result.humanizedHtmlContent),
    wordCountBefore,
    wordCountAfter: countVisibleWords(result.humanizedHtmlContent),
    unavoidableTriggers: result.unavoidableTriggers,
  };
}
