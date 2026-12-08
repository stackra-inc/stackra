/**
 * Stackra file contract:
 * Purpose: `WORKER_BUNDLE_DEFAULTS`, the defaults of a one-Worker app bundle (`createWorkerBundle`): the host suffix of
 *          its services' in-process origins and its platform tick route with the secret binding that guards it.
 * Boundary: data only. Runway's `cloudflare-wfp` settings override each (configuration, not code). `.internal` is the
 *           top-level domain reserved for private use, so an in-process origin never names a public host.
 * Runtime: worker
 * Governing contract: ADR 0542 (amendment of 2026-12-08); STA-3622.
 */

/** The bundle defaults. */
export const WORKER_BUNDLE_DEFAULTS = {
  /** `https://<member>.stackra.internal` is a bundled service's in-process origin. */
  internalDomain: "stackra.internal",
  /** The route a host's scheduler POSTs a firing to, and the secret binding holding its bearer. */
  tick: { route: "/-/tick", secret: "STACKRA_TICK_KEY" },
} as const;
