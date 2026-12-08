/**
 * Stackra file contract:
 * Purpose: `requirementsRefusalOf(findings)`, the refusal message of a white-label build whose scope still has
 *          required Requirements Center items open: names each store, lists the open items as `title (id)` and sends the
 *          member to the console's Requirements Center.
 * Boundary: pure; builds a string only. The wording lives here and in `requirementsGateMissingOf`, nowhere else; the
 *           titles come from the gate's answer (catalogue data), never from code.
 * Runtime: node
 * Governing contract: ADR 0545 (open question 3); STA-3735.
 */
import type { MobileMissingRequirement } from "#node/types/mobile-missing-requirement.type";

/**
 * The message for every store with open required items, in one refusal.
 *
 * @param findings - each store with at least one open item, in the order the accounts were given.
 * @example
 * requirementsRefusalOf([
 *   { store: "app_store", missing: [{ id: "apple_org_enrolment", title: "Enrol the organisation" }] },
 * ]);
 * // "A white-label build under the scope's own account waits on required items: app_store: Enrol the organisation
 * //  (apple_org_enrolment); finish them in the console's Requirements Center (/requirements) and run the job again"
 */
export function requirementsRefusalOf(
  findings: readonly {
    readonly store: string;
    readonly missing: readonly MobileMissingRequirement[];
  }[],
): string {
  const lines = findings.map(
    ({ store, missing }) =>
      `${store}: ${missing.map((item) => `${item.title} (${item.id})`).join(", ")}`,
  );
  return `A white-label build under the scope's own account waits on required items: ${lines.join("; ")}; finish them in the console's Requirements Center (/requirements) and run the job again`;
}
