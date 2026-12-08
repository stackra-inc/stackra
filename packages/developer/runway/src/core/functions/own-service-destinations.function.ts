/**
 * Stackra file contract:
 * Purpose: `ownServiceDestinations(service)`, each environment of a parsed service runway that names its own services
 *          destination (`environments.<env>.destinations.services`, ADR 0542 decision 2), with that name, for the
 *          member destination checks (`checkServiceDestinations`, `plannedServiceDestinations`).
 * Boundary: pure; reads the parsed document only. An environment without its own line takes the root's and is left
 *           out.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2: the destination per service and environment); STA-3559.
 */
import type { ServiceRunway } from "#core/types/service-runway.type";

/**
 * The own services destination of each environment of `service` that writes one.
 *
 * @param service - the parsed service runway.
 * @example
 * ownServiceDestinations(service); // [["production", "cloudflare-workers"], ["staging", "cloudflare-workers"]]
 */
export function ownServiceDestinations(
  service: ServiceRunway,
): [environment: string, destination: string][] {
  return Object.entries(service.environments ?? {}).flatMap(
    ([environment, block]): [string, string][] => {
      const destination = block?.destinations?.services;
      return destination === undefined ? [] : [[environment, destination]];
    },
  );
}
