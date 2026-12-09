/**
 * Stackra file contract:
 * Purpose: `PROVIDER_TIMEOUTS`, the shipped timeouts of the runway providers' outbound calls: `provider` for an API
 *          call and `upload` for a Worker bundle upload, read from the one schema that defines them.
 * Boundary: derived, never authored here: `RunwayConfig$.parse({})` gives the defaults of `providerTimeout` (30 s) and
 *           `uploadTimeout` (60 s), so a change to the configuration's default is this constant's. A host that holds
 *           the `RunwayConfig` passes its own value to `providerFetch` instead.
 * Runtime: node
 * Governing contract: ADR 0260 (amendment 2026-12-09, STA-3923); ADR 0296 (configuration, not code).
 */
import { RunwayConfig$ } from "#core/constants/runway-config-schema.constant";

const SHIPPED = RunwayConfig$.parse({});

/** The shipped timeouts of the runway providers' calls (`RunwayConfig.providerTimeout`, `RunwayConfig.uploadTimeout`). */
export const PROVIDER_TIMEOUTS = Object.freeze({
  /** One provider API call (30 s). */
  provider: SHIPPED.providerTimeout,
  /** One Worker bundle upload (60 s). */
  upload: SHIPPED.uploadTimeout,
});
