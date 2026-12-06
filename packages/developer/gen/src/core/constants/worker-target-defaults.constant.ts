/**
 * Stackra file contract:
 * Purpose: `WORKER_TARGET_DEFAULTS`, what gen writes into a Workers service's entry and facts when its Runway settings
 *          name nothing else: the version proof names, the probe paths and the cron mode.
 * Boundary: data only. The values equal `WORKER_SERVICE_DEFAULTS` of @stackra/app/worker and Runway's
 *           `WORKER_VERSION` (`CF_VERSION_METADATA`, `x-stackra-version`, `/-/version`) and the engine target's probe
 *           paths (`/healthz`, `/readyz`), so Runway's smoke checks and version proof read either target the same way;
 *           gen imports neither package, so the equality is held by the tests of each. The cron mode equals the
 *           scheduler's `scheduler.workers.mode` default (`tick`).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 4); ADR 0536 (gate 2: version proof).
 */

/** The defaults of a Workers target. */
export const WORKER_TARGET_DEFAULTS = {
  version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
  probes: { health: "/healthz", ready: "/readyz" },
  cronMode: "tick",
} as const;
