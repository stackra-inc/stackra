/**
 * Stackra file contract:
 * Purpose: `BreakerState`, where a provider's circuit breaker stands: `closed` (calls go through), `open` (calls are
 *          refused until the cooldown ends) or `half_open` (one trial call decides).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: gateways, with a circuit breaker and fallback order).
 */

/** A circuit breaker's state. */
export type BreakerState = "closed" | "open" | "half_open";
