/**
 * Stackra file contract:
 * Purpose: `checkServiceDestinations(root, service, member)`, the driver check of a service member's own
 *          `environments.<env>.destinations.services` (ADR 0542 decision 2), the member half of `checkDestinations`:
 *          the name must run services (`SERVICE_TARGETS`) and have a driver, or one on the way (`PLANNED_DESTINATIONS`,
 *          which `runway validate` warns about through `plannedServiceDestinations`), and a member sent to
 *          `cloudflare-workers` must have its entry under the root's `targets.cloudflare-workers.members` (by its key
 *          or its `path`), which is what the Workers deploy ships. Without these, a misspelt destination made gen
 *          write nothing and the deploy skip the service, and a member missing from the Workers members was generated
 *          for Workers and never shipped, all without a word.
 * Boundary: pure; returns every failure instead of throwing, for `runway validate` and `stackra validate` to print with
 *           the file. The member entry is matched as gen's `readWorkerTarget` matches it: the key, or the folder
 *           relative to the repository (`services/identity`).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2: the destination per service and environment); ADR 0352 (decision 1);
 *                     owner decision O8 (2026-11-04); STA-3559.
 */
import { DRIVEN_TARGETS } from "#core/constants/driven-targets.constant";
import { PLANNED_DESTINATIONS } from "#core/constants/planned-destinations.constant";
import { SERVICE_TARGETS } from "#core/constants/service-targets.constant";
import { ownServiceDestinations } from "#core/functions/own-service-destinations.function";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";
import type { ServiceRunway } from "#core/types/service-runway.type";

/** The destination that runs a generated service on Cloudflare Workers. */
const WORKERS = "cloudflare-workers";

/** A service member's identity: its runway key and its folder relative to the repository root. */
type ServiceMember = { readonly key: string; readonly path: string };

/** Each environment of `service` that names its own services destination, with that name. */

/** Whether the root's `targets.cloudflare-workers.members` lists `member`, by key or by `path`. */
function listedOnWorkers(root: RootRunway, member: ServiceMember): boolean {
  const block: unknown = root.targets?.[WORKERS];
  const members: unknown =
    typeof block === "object" && block !== null
      ? (block as { members?: unknown }).members
      : undefined;
  if (typeof members !== "object" || members === null) return false;
  return Object.entries(members as Record<string, unknown>).some(
    ([key, entry]) =>
      key === member.key ||
      (typeof entry === "object" &&
        entry !== null &&
        (entry as { path?: unknown }).path === member.path),
  );
}

/**
 * Every own services destination of `service` that no driver serves, and every Workers one the root does not ship;
 * `[]` when each is right.
 *
 * @param root - the parsed root runway.
 * @param service - the parsed service runway.
 * @param member - the member's key and folder (`{ key: "identity", path: "services/identity" }`).
 * @example
 * checkServiceDestinations(root, service, { key: "identity", path: "services/identity" });
 * // [{ path: "environments.staging.destinations.services", message: "No driver ships services to cloudfare-workers: …" }]
 */
export function checkServiceDestinations(
  root: RootRunway,
  service: ServiceRunway,
  member: ServiceMember,
): RunwayIssue[] {
  // A destination that runs services and has a driver, or one on the way (warned about, not refused).
  const allowed = new Set(
    [...DRIVEN_TARGETS.destinations, ...PLANNED_DESTINATIONS].filter((name) =>
      SERVICE_TARGETS.has(name),
    ),
  );
  const names = [...allowed].join(", ");
  return ownServiceDestinations(service).flatMap(([environment, destination]): RunwayIssue[] => {
    const path = `environments.${environment}.destinations.services`;
    if (!allowed.has(destination))
      return [
        {
          path,
          message: `No driver ships services to ${destination}: use one of ${names}, or remove the line to take the root's`,
        },
      ];
    if (destination === WORKERS && !listedOnWorkers(root, member))
      return [
        {
          path,
          message: `${member.key} is sent to ${WORKERS} but the root runway's targets.${WORKERS}.members has no entry for it (key ${member.key} or path ${member.path}), so no deploy would ship it`,
        },
      ];
    return [];
  });
}
