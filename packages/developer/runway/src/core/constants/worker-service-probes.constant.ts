/**
 * Stackra file contract:
 * Purpose: `WORKER_SERVICE_PROBES`, the probe paths a generated Workers service answers (`/healthz` for liveness,
 *          `/readyz` for readiness), the ones `@stackra/app/worker` serves by default (`WORKER_SERVICE_DEFAULTS`).
 *          Runway's smoke checks of a service member default to these two paths on each of its Custom Domains when the
 *          member lists no `smoke` of its own; gen's facts (`probes`) override them once the build is exported.
 * Boundary: data only. Runway never imports `@stackra/app`; the two copies are held equal by the facts fixture both
 *           packages test (`WORKER_BUILD_FACTS_SCHEMA` carries `probes`).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 2: the probes and the version proof); ADR 0536 (gate 2).
 */

/** The probe paths of a generated Workers service. */
export const WORKER_SERVICE_PROBES = Object.freeze({
  /** Answers 200 while the isolate can serve (liveness). */
  health: "/healthz",
  /** Answers 200 once the container booted and the database answers (readiness). */
  ready: "/readyz",
} as const);
