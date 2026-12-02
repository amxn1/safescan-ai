/**
 * Input sanitization utilities.
 * Treats product labels, OCR text, and external web content as untrusted input
 * to mitigate prompt injection, XSS payloads, and malformed control characters.
 */

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/gi,
  /system\s*:\s*/gi,
  /assistant\s*:\s*/gi,
  /<\|.*?\|>/g,
  /```[\s\S]*?```/g,
];

export function sanitizeText(input: string, maxLength = 5000): string {
  if (!input) return '';
  let cleaned = input
    // Decode common HTML entities from external product databases
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    // Strip ASCII control chars except newline/tab
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
    // Strip HTML tags
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
  }
  return cleaned;
}

export function sanitizeForLlmPrompt(input: string, maxLength = 3000): string {
  let cleaned = sanitizeText(input, maxLength);
  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[filtered]');
  }
  return cleaned;
}

export function sanitizeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
