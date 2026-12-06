/**
 * Stackra file contract:
 * Purpose: `RealtimeConformanceTiming`, how long a case of `runRealtimeDriverConformance` waits for a message that
 *          must arrive and before it asserts that nothing did.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0142; ADR 0542 (conformance plan).
 */

/** How long a case waits, in milliseconds. */
export interface RealtimeConformanceTiming {
  /** The longest wait for a message that must arrive. */
  readonly timeoutMs: number;

  /** The wait before asserting that nothing arrived. */
  readonly quietMs: number;
}
