/**
 * Stackra file contract:
 * Purpose: `blockedByOf(definition, statuses)`, the dependencies of a requirement that are not done yet.
 * Boundary: pure; a dependency with no status is not done.
 * Runtime: isomorphic
 * Governing contract: STA-3735 (dependencies).
 */
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";

/**
 * In the definition's own order.
 *
 * @example
 * blockedByOf(appleEnrolment, new Map([["duns_number", "in_progress"]])); // ["duns_number"]
 */
export function blockedByOf(
  definition: RequirementDefinition,
  statuses: ReadonlyMap<string, RequirementStatus>,
): string[] {
  return definition.dependsOn.filter((id) => statuses.get(id) !== "done");
}
