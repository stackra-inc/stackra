/**
 * Stackra file contract:
 * Purpose: `definedLines(text, prefix)`, each `- **FR-001** rest` line's id and rest, struck or not.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * Id → the rest of its line (after the closing `**`).
 *
 * @param text - the document.
 * @param prefix - the id prefix, a regular-expression source.
 * @example
 * definedLines("- **SC-001**: fast — verified by: k6", "SC").get("SC-001"); // ": fast — verified by: k6"
 */
export function definedLines(text: string, prefix: string): Map<string, string> {
  const out = new Map<string, string>();
  const re = new RegExp(`^\\s*[-*] (?:~~)?\\*\\*(${prefix}-\\d+)\\*\\*(?:~~)?(.*)$`, "gm");
  for (const m of stripComments(text).matchAll(re)) out.set(m[1] ?? "", m[2] ?? "");
  return out;
}
