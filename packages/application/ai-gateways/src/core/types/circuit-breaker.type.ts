/**
 * Stackra file contract:
 * Purpose: `CircuitBreaker`, what `createCircuitBreaker` returns: its state, and `run`, which calls a provider through
 *          it with a timeout and an abort signal.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { BreakerState } from "#core/types/breaker-state.type";

/** One provider's breaker. */
export interface CircuitBreaker {
  /** Where it stands now (an open breaker past its cooldown reads `half_open`). */
  readonly state: () => BreakerState;

  /**
   * Runs `work` through the breaker: refused with code `circuit_open` while open, failed with `gateway_timeout`
   * (and `signal` aborted) when it outlasts the timeout.
   */
  readonly run: <T>(work: (signal: AbortSignal) => Promise<T>) => Promise<T>;
}
