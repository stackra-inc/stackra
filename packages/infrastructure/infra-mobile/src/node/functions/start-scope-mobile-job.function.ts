/**
 * Stackra file contract:
 * Purpose: `startScopeMobileJob(request)`, the mobile job a tenant starts for its white-label app (bring your own
 *          accounts, ADR 0439 decision 8): reads the app from the root runway, finds the store accounts the event's
 *          scope has connected (`storeConnectionsOf`), refuses an `own` job a needed store has no connection for,
 *          resolves each store's account (`storeAccountsOf`: the scope's own where connected, else the platform's),
 *          and starts the white-label job with them (`startWhiteLabelJob`), which builds under the scope's own bundle
 *          ids and EAS project from the event.
 * Boundary: reads the root runway and the scope's connections (ids only, never a key); runs no command itself. The
 *           connection store answers only the event's scope, so another tenant's accounts are never used, and a
 *           disconnected (revoked) account is not found by the next job. The white-label job's own checks still run
 *           (the entitlement, the offered modes, and ADR 0545: never a member's binary under the platform's App Store
 *           account, and an own-account build only with `connectionFacts`, its team, listing and Requirements Center
 *           checks). No store submission happens here: the store workflow submits, and only in a live run.
 * Runtime: node
 * Governing contract: ADR 0439 (decision 8 and enforcement); ADR 0308; app-shells D14; STA-3666; ADR 0545
 *                     (decision 6); STA-3734.
 */
import { join } from "node:path";

import { MobileStore } from "@stackra/integrations/contracts";
import { readRunway, startWhiteLabelJob, type MobileJobResult } from "@stackra/runway/node";

import { MobileInfraInvalidError } from "#core/errors/mobile-infra-invalid.error";
import { storeAccountsOf } from "#core/functions/store-accounts-of.function";
import { storeConnectionsOf } from "#core/functions/store-connections-of.function";
import type { ScopeMobileJobRequest } from "#node/types/scope-mobile-job-request.type";

/**
 * Starts a tenant's mobile job.
 *
 * @throws MobileInfraInvalidError when the app is not in the root runway, or an `own` job lacks the scope's own
 *         account for a store the app targets; the white-label job's refusals otherwise.
 * @example
 * await startScopeMobileJob({ event, connections, accounts: "own", repository: ".", templateDir, environment });
 */
export async function startScopeMobileJob(
  request: ScopeMobileJobRequest,
): Promise<MobileJobResult> {
  const {
    connections,
    connectionFacts,
    accounts = "own-or-managed",
    start = startWhiteLabelJob,
    ...job
  } = request;
  const { event } = job;
  const entry = readRunway(join(job.repository, "runway.yaml"), "root").mobile?.[event.app];
  if (entry === undefined)
    throw new MobileInfraInvalidError("the tenant mobile job", [
      { path: `mobile.${event.app}`, message: "No such mobile app in the root runway" },
    ]);
  const connected = await storeConnectionsOf(connections);
  // The scope's identity decides which stores it targets, as the build does.
  const identity = {
    ...entry.identity,
    ...(event.identity.ios === null ? {} : { ios: event.identity.ios }),
    ...(event.identity.android === null ? {} : { android: event.identity.android }),
  };
  if (accounts === "own") {
    const needed = [
      ...(identity.ios === undefined ? [] : [MobileStore.AppStore]),
      ...(identity.android === undefined ? [] : [MobileStore.GooglePlay]),
    ];
    const missing = needed.filter((store) => !connected.some((own) => own.store === store));
    if (missing.length > 0)
      throw new MobileInfraInvalidError(
        "the tenant mobile job",
        missing.map((store) => ({
          path: `connections.${store}`,
          message: `Connect the scope's own ${store === MobileStore.AppStore ? "App Store Connect key" : "Google Play service account"} first`,
        })),
      );
  }
  return start({
    ...job,
    // Runway's ADR 0545 port is named `connections` there; this job's own `connections` is the scope's store.
    ...(connectionFacts === undefined ? {} : { connections: connectionFacts }),
    stores: storeAccountsOf({ ...entry, identity }, connected),
  });
}
