/**
 * Stackra file contract:
 * Purpose: `stripComments(text)`, Markdown without its HTML comments, which hold template guidance, never content.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0's `strip`).
 */

/**
 * The text with every `<!-- … -->` removed.
 *
 * @param text - a spec, plan or tasks document.
 * @example
 * stripComments("a<!-- hint -->b"); // "ab"
 */
export function stripComments(text: string): string {
  return text.replaceAll(/<!--[\s\S]*?-->/g, "");
}
