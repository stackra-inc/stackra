/**
 * Stackra file contract:
 * Purpose: `WorkerBundleTick`, the platform tick route of a one-Worker app bundle: the path a host's scheduler POSTs a
 *          Cron Trigger firing to (`{ "cron": "* * * * *" }`), and the binding that holds the bearer it must send.
 *          A Workers for Platforms host whose user Workers have no Cron Triggers ticks each app this way.
 * Boundary: a type only. The bearer is a Worker secret read by binding name per request; an unset secret turns the
 *           route off (it answers 404, fail closed).
 * Runtime: worker
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0173 (secrets by name); STA-3622.
 */

/** The tick route of a bundle. */
export interface WorkerBundleTick {
  /** The path the host POSTs a firing to (`/-/tick`). */
  readonly route: string;

  /** The secret binding holding the bearer the host sends (`STACKRA_TICK_KEY`). */
  readonly secret: string;
}
