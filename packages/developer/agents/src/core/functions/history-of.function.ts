/**
 * Stackra file contract:
 * Purpose: `historyOf(text)`, a spec's `## Status history` section.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { sectionOf } from "#core/functions/section-of.function";

/**
 * The section's text, or `""`.
 *
 * @param text - spec.md's text.
 * @example
 * historyOf("## Status history\n- 2026-11-01 → Clarified\n"); // "- 2026-11-01 → Clarified\n"
 */
export function historyOf(text: string): string {
  return sectionOf(text, "Status history") ?? "";
}
