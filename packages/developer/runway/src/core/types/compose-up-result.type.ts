/**
 * Stackra file contract:
 * Purpose: `ComposeUpResult`, what a `ComposeHost` answers for one `docker compose up --wait` (STA-3856 gap G1): whether
 *          every service came up healthy in time, and each service's state.
 * Boundary: type only; states, never a value.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */
import type { ComposeServiceState } from "#core/types/compose-service-state.type";

/** One up's outcome. */
export type ComposeUpResult = {
  /** True when the up finished and every service runs, healthy where it has a health check. */
  readonly healthy: boolean;
  /** Each service's state after the up. */
  readonly services: readonly ComposeServiceState[];
};
