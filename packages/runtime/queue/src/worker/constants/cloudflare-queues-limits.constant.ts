/**
 * Stackra file contract:
 * Purpose: `CLOUDFLARE_QUEUES_LIMITS`, the limits of the Cloudflare Queues platform the `./worker` entry works within:
 *          the longest delay a message may be sent or retried with (12 hours), and how long a delivery whose job row is
 *          not visible yet waits before it is tried again.
 * Boundary: a frozen constant. These are the platform's own limits and the mechanics of reading a row a moment after
 *           its transaction commits, not business settings: every tunable choice (the binding names, the message cap,
 *           the commit grace, the sweep) is configuration (`queue.broker.cloudflareQueues`, `queue.cloudflareQueues`).
 *           Internal to this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4: Cloudflare Queues); ADR 0148 (decisions 1 and 3).
 */

/** The Cloudflare Queues limits. */
export const CLOUDFLARE_QUEUES_LIMITS = Object.freeze({
  /** The longest `delaySeconds` Queues accepts on `send` and `retry`: 12 hours. */
  maxDelaySeconds: 43_200,
  /** How long a delivery whose row is not visible yet (its push has not committed) waits before it is tried again. */
  notVisibleRetrySeconds: 5,
});
