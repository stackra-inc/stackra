/**
 * Stackra file contract:
 * Purpose: `IN_PROCESS_SCHEDULER`, the switch of the in-process scheduler (loop 1 plan, item A3: "the service's own
 *          timer on a target that's always on"): the environment variable a self-hosted target sets
 *          (`STACKRA_SCHEDULER`), the value that turns the timer on (`in-process`), and the tick interval (one minute,
 *          the resolution of a cron).
 * Boundary: data only. Runway's Compose target sets the variable on the app service; a managed cloud never sets it,
 *           so there the engine's CronJobs stay the only trigger and no cron fires twice.
 * Runtime: isomorphic
 * Governing contract: ADR 0148 (decision 4: on-prem, `run` is the timer); the 2026-12-04 loop 1 plan, step 10, item A3.
 */

/** The in-process scheduler's switch and interval. */
export const IN_PROCESS_SCHEDULER = Object.freeze({
  /** The environment variable a self-hosted target sets. */
  variable: "STACKRA_SCHEDULER",
  /** The value that starts the timer. */
  value: "in-process",
  /** The tick interval: one minute. */
  intervalMs: 60_000,
  /** How long after each minute boundary the tick runs, so a timer that fires a little early is still in the slot. */
  marginMs: 50,
});
