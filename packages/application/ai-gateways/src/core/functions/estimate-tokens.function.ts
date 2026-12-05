/**
 * Stackra file contract:
 * Purpose: `estimateTokens(text)`, a tokenizer-free, conservative token count for metering when a provider reports
 *          none (a stream cut before its usage arrived): one token per two UTF-8 bytes, rounded up, which never
 *          under-counts Latin text (about four bytes a token) and stays safe for Arabic and other non-Latin scripts
 *          (two or more bytes a character).
 * Boundary: pure; an estimate, used only until the provider's own usage arrives.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 29 and 34).
 */

/**
 * A conservative token count of `text`.
 *
 * @example
 * estimateTokens("مرحبا"); // 5 (10 UTF-8 bytes)
 */
export function estimateTokens(text: string): number {
  return Math.ceil(new TextEncoder().encode(text).length / 2);
}
