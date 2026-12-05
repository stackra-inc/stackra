/**
 * Stackra file contract:
 * Purpose: `CircuitBreakerOptions`, how a provider's breaker behaves: how many failures in a row open it, how long it
 *          stays open, how long one call may take, and the clock it reads.
 * Boundary: a type only; the numbers are configuration (per provider), never constants in a driver.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/** How a breaker behaves. */
export interface CircuitBreakerOptions {
  /** Failures in a row that open the breaker. */
  readonly failures: number;

  /** How long the breaker stays open before one trial call, in milliseconds. */
  readonly cooldownMs: number;

  /** How long one call may take before it counts as failed, in milliseconds. */
  readonly timeoutMs: number;

  /** The current time in epoch milliseconds (`Date.now` by default; tests pass a fake). */
  readonly now?: (() => number) | undefined;
}
