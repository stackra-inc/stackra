/**
 * Stackra file contract:
 * Purpose: `statusLine(text)`, a spec's whole `**Status**:` line, trimmed.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { stripComments } from "#core/functions/strip-comments.function";

/**
 * The line, or `""` when absent.
 *
 * @param text - spec.md's text.
 * @example
 * statusLine("x\n**Status**: Draft  \n"); // "**Status**: Draft"
 */
export function statusLine(text: string): string {
  return /^\*\*Status\*\*:.*$/m.exec(stripComments(text))?.[0].trim() ?? "";
}
