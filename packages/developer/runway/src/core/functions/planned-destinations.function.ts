/**
 * Stackra file contract:
 * Purpose: `plannedDestinations(root)`, the environments of a parsed root runway that ship to a destination whose
 *          driver is planned but not built (`PLANNED_DESTINATIONS`, empty since `compose` was driven). `runway validate`
 *          prints each as a warning: the file is right, and a deploy of that environment is refused until the driver
 *          lands.
 * Boundary: pure; warnings only. `checkDestinations` refuses every other undriven destination, and `providerFor`
 *           refuses a planned one at deploy time, so no guard is loosened.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 1); plan A42, loop 1 step 10; STA-3273.
 */
import { PLANNED_DESTINATIONS } from "#core/constants/planned-destinations.constant";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/**
 * One warning per destination line that names a planned destination.
 *
 * @param root - the parsed root runway (as the loaders give it, defaults applied).
 * @example
 * plannedDestinations(root); // [] while no destination is planned
 */
export function plannedDestinations(root: RootRunway): RunwayIssue[] {
  const planned = new Set(PLANNED_DESTINATIONS);
  return Object.entries(root.environments).flatMap(([environment, block]) =>
    Object.entries(block?.destinations ?? {})
      .filter(([, destination]) => planned.has(destination))
      .map(([kind, destination]) => ({
        path: `environments.${environment}.destinations.${kind}`,
        message: `${destination} has no released driver yet, so a deploy of this environment is refused until it has one`,
      })),
  );
}
