/**
 * Stackra file contract:
 * Purpose: `planProperties(plan)`, the correctness properties of a plan.md: each `- **P-001** … Validates: FR-001,
 *          FR-003` line's id and the FRs it validates.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0's `properties`).
 */
import { definedLines } from "#core/functions/defined-lines.function";

/**
 * P → the FRs it validates.
 *
 * @param plan - plan.md's text.
 * @example
 * planProperties("- **P-001**: x. Validates: FR-001, FR-002").get("P-001"); // ["FR-001", "FR-002"]
 */
export function planProperties(plan: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [id, rest] of definedLines(plan, "P")) {
    const validates = /Validates:\s*(.*)$/i.exec(rest)?.[1] ?? "";
    out.set(
      id,
      [...validates.matchAll(/\bFR-\d+\b/g)].map((m) => m[0]),
    );
  }
  return out;
}
