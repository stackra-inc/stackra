/**
 * Stackra file contract:
 * Purpose: `plannedServiceDestinations(service)`, the environments of a parsed service runway whose own services
 *          destination (ADR 0542 decision 2) has a driver planned but not built (`PLANNED_DESTINATIONS`), the member half
 *          of `plannedDestinations`. `runway validate` prints each as a warning. The list is empty since `compose`
 *          was driven (STA-3273), so today it returns no warning; it stays for the next planned destination.
 * Boundary: pure; warnings only. `checkServiceDestinations` refuses every other undriven name, and `providerFor`
 *           refuses a planned one at deploy time, so no guard is loosened.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 1); ADR 0542 (decision 2); plan A42, loop 1 step 10; STA-3559; STA-3273.
 */
import { PLANNED_DESTINATIONS } from "#core/constants/planned-destinations.constant";
import { ownServiceDestinations } from "#core/functions/own-service-destinations.function";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { ServiceRunway } from "#core/types/service-runway.type";

/**
 * One warning per own services destination of `service` that names a planned destination.
 *
 * @param service - the parsed service runway.
 * @example
 * plannedServiceDestinations(service);
 * // [] while `PLANNED_DESTINATIONS` is empty; one `{ path, message }` per planned own line otherwise
 */
export function plannedServiceDestinations(service: ServiceRunway): RunwayIssue[] {
  const planned = new Set(PLANNED_DESTINATIONS);
  return ownServiceDestinations(service)
    .filter(([, destination]) => planned.has(destination))
    .map(([environment, destination]) => ({
      path: `environments.${environment}.destinations.services`,
      message: `${destination} is self-hosting on one Docker host; its driver is not released yet, so \`runway deploy\` refuses this environment until it is`,
    }));
}
