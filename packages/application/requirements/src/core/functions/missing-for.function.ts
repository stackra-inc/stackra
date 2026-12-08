/**
 * Stackra file contract:
 * Purpose: `missingFor(catalogue, snapshots, store)`, the publishing gate's answer: the required requirements of
 *          `store` the scope has not done, each with its id and English title.
 * Boundary: pure; the same rule as `checklistOf`'s `missing`, in the shape runway's mobile job takes
 *           (`MissingRequirement`). An empty list lets the build run.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (owner answer 3); STA-3734; STA-3735 ("publishing gate").
 */
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { MissingRequirement } from "#contracts/types/missing-requirement.type";
import type { RequirementCatalogue } from "#contracts/types/requirement-catalogue.type";
import type { ProgressSnapshot } from "#core/types/progress-snapshot.type";

/**
 * In catalogue order.
 *
 * @example
 * missingFor(catalogue, snapshots, "google_play"); // [{ id: "google_play_connection", title: "Play Console access" }]
 */
export function missingFor(
  catalogue: RequirementCatalogue,
  snapshots: readonly ProgressSnapshot[],
  store: RequirementStore,
): MissingRequirement[] {
  const done = new Set(
    snapshots
      .filter((snapshot) => snapshot.status === "done")
      .map((snapshot) => snapshot.requirementId),
  );
  return catalogue.requirements
    .filter((definition) => definition.required && definition.stores.includes(store))
    .filter((definition) => !done.has(definition.id))
    .map((definition) => ({ id: definition.id, title: definition.title["en"] ?? definition.id }));
}
