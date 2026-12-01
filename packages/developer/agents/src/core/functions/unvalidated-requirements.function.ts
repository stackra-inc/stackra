/**
 * Stackra file contract:
 * Purpose: `unvalidatedRequirements(plan, spec)`, the live FRs that no `P-###` property of plan.md validates and that
 *          spec.md does not mark example-only.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; STA-2941 (ported from Figentra Flow 0.11.0).
 */
import { definedIds } from "#core/functions/defined-ids.function";
import { definedLines } from "#core/functions/defined-lines.function";
import { planProperties } from "#core/functions/plan-properties.function";

/**
 * One problem per unvalidated FR.
 *
 * @param plan - plan.md's text.
 * @param spec - spec.md's text.
 * @example
 * unvalidatedRequirements("", "- **FR-001**: a"); // ["plan.md: FR-001 is validated by no P-### …"]
 */
export function unvalidatedRequirements(plan: string, spec: string): string[] {
  const validated = new Set([...planProperties(plan).values()].flat());
  const lines = definedLines(spec, "FR");
  return [...definedIds(spec, "FR").live]
    .filter((fr) => !validated.has(fr) && !/example-only/i.test(lines.get(fr) ?? ""))
    .map((fr) => `plan.md: ${fr} is validated by no P-### (or mark it example-only in spec.md)`);
}
