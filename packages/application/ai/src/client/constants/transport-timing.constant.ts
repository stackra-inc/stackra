/**
 * Stackra file contract:
 * Purpose: `TRANSPORT_TIMING`, the default timing of the assistant transports: a heartbeat ping every 15 seconds, a
 *          socket counted dead after 50 seconds of silence, and reconnect backoff doubling from half a second to a
 *          cap of 30 seconds with up to a quarter of jitter.
 * Boundary: data only, frozen. Each transport takes its own overrides in its options; these are the values the
 *           Agentic session socket proved (`connectSession`, handed over under ADR 0538 decision 40).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 13 and 40).
 */

/** Default transport timing, in milliseconds. */
export const TRANSPORT_TIMING = Object.freeze({
  /** How often an open socket sends `ping`. */
  heartbeat: 15_000,
  /** How long without any message counts as a dead socket. */
  silence: 50_000,
  /** The first reconnect delay. */
  backoffBase: 500,
  /** The longest reconnect delay, before jitter. */
  backoffCap: 30_000,
  /** The share of the delay added at random, so clients do not reconnect in step. */
  backoffJitter: 0.25,
});
