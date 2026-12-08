/**
 * Stackra file contract:
 * Purpose: `requirementsGateOf(gate)`, the publishing gate as the function runway's mobile job takes
 *          (`MobileRequirementsGate`): given a scope and a store, the required items not done.
 * Boundary: an adapter only; the shape matches runway's type structurally, so neither package depends on the other.
 *           The OS service that starts a member's mobile job passes it as `requirements` in the job request.
 * Runtime: node
 * Governing contract: ADR 0545 (owner answer 3); STA-3734; STA-3735 ("a publishing gate function that run-mobile-job
 *                     can call").
 */
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { MissingRequirement } from "#contracts/types/missing-requirement.type";
import type { PublishingGateService } from "#node/services/publishing-gate.service";

/**
 * Bind once and hand it to the job.
 *
 * @example
 * await runMobileJob({ ...request, requirements: requirementsGateOf(gate) });
 */
export function requirementsGateOf(
  gate: PublishingGateService,
): (query: {
  readonly scope: string;
  readonly store: RequirementStore;
}) => Promise<readonly MissingRequirement[]> {
  return (query) => gate.missing(query.scope, query.store);
}
