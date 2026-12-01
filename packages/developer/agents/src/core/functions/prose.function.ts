/**
 * Stackra file contract:
 * Purpose: `prose(text)`, Markdown without fenced blocks and inline code, which quote text rather than state it.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-28); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { fences } from "#core/functions/fences.function";

/**
 * The stated text.
 *
 * @param text - Markdown.
 * @example
 * prose("say `[x]`\n```\n[y]\n```"); // "say "
 */
export function prose(text: string): string {
  return fences(text).rest.replaceAll(/`[^`\n]*`/g, "");
}
