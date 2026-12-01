/**
 * Stackra file contract:
 * Purpose: `statusWordOf(text)`, a spec's declared `**Status**`, lower-cased.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120 (spec states); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The status word, or `""` when the spec declares none.
 *
 * @param text - spec.md's text.
 * @example
 * statusWordOf("**Status**: Planned — Approved by owner 2026-11-01"); // "planned"
 */
export function statusWordOf(text: string): string {
  return /^\*\*Status\*\*:\s*([A-Za-z]+)/m.exec(stripComments(text))?.[1]?.toLowerCase() ?? "";
}
