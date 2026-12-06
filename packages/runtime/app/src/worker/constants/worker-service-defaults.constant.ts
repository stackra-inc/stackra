/**
 * Stackra file contract:
 * Purpose: `WORKER_SERVICE_DEFAULTS`, the defaults `createWorkerService` takes for an option the generated entry left
 *          out: the version proof names and the probe paths.
 * Boundary: data only. The version names equal Runway's `WORKER_VERSION` and the probe paths equal the engine
 *           target's (`/healthz`, `/readyz`), so Runway's smoke checks and version proof read a Workers service and an
 *           engine service the same way. Runway's member settings override them through gen.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 2); ADR 0536 (gate 2).
 */

/** The defaults of a Workers service. */
export const WORKER_SERVICE_DEFAULTS = {
  version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
  probes: { health: "/healthz", ready: "/readyz" },
} as const;
