/**
 * Stackra file contract:
 * Purpose: `sentence(text)`, a description as one sentence: trimmed, with a full stop added when it ends without one,
 *          so a generated doc comment or header reads as a sentence whatever the caller typed.
 * Boundary: pure.
 * Runtime: node
 * Governing contract: ADR 0007 (doc comments open with a purpose sentence); STA-3294 question 7.
 */

/**
 * Turns `text` into one sentence that ends with a full stop, a question mark or an exclamation mark.
 *
 * @example
 * sentence("A note"); // "A note."
 * sentence("Is it paid?"); // "Is it paid?"
 */
export function sentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}
