/**
 * Stackra file contract:
 * Purpose: `ComposeServiceState`, one service of a stack as `docker compose ps` reports it after an up (STA-3856 gap
 *          G1): its name, its state (`running`, `exited`, `restarting`) and its health (`healthy`, `unhealthy`,
 *          `starting`, or empty when it has no health check).
 * Boundary: type only; no log line, no value.
 * Runtime: isomorphic
 * Governing contract: STA-3856.
 */

/** One service's state after an up. */
export type ComposeServiceState = {
  /** The Compose service name. */
  readonly service: string;
  /** The container state (`running`, `exited`, …). */
  readonly state: string;
  /** The health check's answer, or "" when the service has none. */
  readonly health: string;
};
