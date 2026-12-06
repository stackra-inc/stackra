/**
 * Stackra file contract:
 * Purpose: `WORKER_RELAY_LIMITS`, how far one firing of the minute Cron Trigger drains the outbox on Workers
 *          (`relayOutbox`): at most `maxPasses` relay passes (each up to the relay's batch of messages and of changes),
 *          and no new pass once `budgetMs` has gone by since the firing began. One pass a minute would cap a service at
 *          one batch of events a minute; these let a backlog drain within the firing.
 * Boundary: a frozen constant. These are the Cloudflare platform's limits, not business settings: a Cron Trigger that
 *           fires more often than hourly may run 30 seconds of wall time, and an invocation may make 1,000
 *           subrequests (each published event is one), so five passes of 100 messages leave room for the queue's
 *           sweep (`publishDueJobs`, up to `queue.cloudflareQueues.sweepLimit`) in the same firing, and a 20-second
 *           budget leaves room for its last pass to finish. Every tunable choice (the batch window, the retention)
 *           stays configuration (`outbox`). Internal to this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4: the minute Cron Trigger); ADR 0511; ADR 0078 (the outbox relay).
 */

/** The limits of one relay firing on Workers. */
export const WORKER_RELAY_LIMITS = Object.freeze({
  /** The most relay passes one firing runs. */
  maxPasses: 5,
  /** Milliseconds after the firing began past which no new pass starts. */
  budgetMs: 20_000,
});
