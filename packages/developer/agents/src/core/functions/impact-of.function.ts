/**
 * Stackra file contract:
 * Purpose: `impactOf(spec)`, the text of a spec's `## Impact` section (`""` when it has none).
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { sectionOf } from "#core/functions/section-of.function";

/**
 * The section's text.
 *
 * @param spec - spec.md's text.
 * @returns the Impact answers.
 * @example
 * impactOf("## Impact\n- **Packages touched**: packages/developer/cli\n"); // "- **Packages touched**: …\n"
 */
export function impactOf(spec: string): string {
  return sectionOf(spec, "Impact") ?? "";
}
