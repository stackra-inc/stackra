/**
 * Stackra file contract:
 * Purpose: `CircuitBreaker`, what `createCircuitBreaker` returns: its state, `run`, which calls a provider through it
 *          with a timeout and an abort signal, and `report`, which counts how a call that outlived `run` (a stream)
 *          ended.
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
   * (and `signal` aborted) when it outlasts the timeout. A failure counts only when it is the provider's fault
   * (`isProviderFault`): not when `outer` (the caller's signal) aborted it.
   */
  readonly run: <T>(
    work: (signal: AbortSignal) => Promise<T>,
    outer?: AbortSignal | undefined,
  ) => Promise<T>;

  /** The time limit of one call (and of each idle gap of a stream), in milliseconds. */
  readonly timeoutMs: number;

  /** Counts how a call that outlived `run` ended (a stream's later failure or stall). */
  readonly report: (outcome: "ok" | "failed") => void;
}
