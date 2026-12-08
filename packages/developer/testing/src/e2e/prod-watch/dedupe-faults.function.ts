/**
 * Stackra file contract:
 * Purpose: `dedupeFaults(faults, quiet)`, the faults of a run as one group per signature (`faultSignature`), with the
 *          known faults a member quieted left out (STA-3695): the same fault across locales, devices and colour schemes
 *          raises one alert, and a quieted one raises none.
 * Boundary: pure; keeps the order faults were first seen in.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import { faultSignature } from "#e2e/prod-watch/fault-signature.function";
import type { FaultGroup } from "#e2e/prod-watch/fault-group.type";
import type { ProdFault } from "#e2e/prod-watch/prod-fault.type";
import type { WatchFaultsOptions } from "#e2e/prod-watch/watch-faults-options.type";

/**
 * The groups of `faults`.
 *
 * @param faults - every fault of the run.
 * @param quiet - the known faults to leave out.
 * @example
 * dedupeFaults([{ kind: "overflow", path: "/en/", detail: "412px", project: "en-phone" },
 *   { kind: "overflow", path: "/ar/", detail: "412px", project: "ar-phone" }]);
 * // [{ signature: "overflow |  | /:locale/ | :npx", count: 2, projects: ["ar-phone", "en-phone"], first: … }]
 */
export function dedupeFaults(
  faults: readonly ProdFault[],
  quiet: WatchFaultsOptions["quiet"] = [],
): FaultGroup[] {
  const groups = new Map<string, { first: ProdFault; count: number; projects: Set<string> }>();
  for (const fault of faults) {
    const signature = faultSignature(fault);
    if (
      quiet.some(({ match }) =>
        typeof match === "string" ? signature.includes(match) : match.test(signature),
      )
    )
      continue;
    const group = groups.get(signature) ?? { first: fault, count: 0, projects: new Set<string>() };
    group.count += 1;
    if (fault.project !== undefined) group.projects.add(fault.project);
    groups.set(signature, group);
  }
  return [...groups].map(([signature, group]) => ({
    signature,
    first: group.first,
    count: group.count,
    projects: [...group.projects].toSorted(),
  }));
}
