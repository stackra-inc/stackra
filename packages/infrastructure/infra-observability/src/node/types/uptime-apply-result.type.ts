/**
 * Stackra file contract:
 * Purpose: `UptimeApplyResult`, what `applyUptimeMonitors` did (or, in a dry run, would do) to the account's uptime
 *          monitors: the names it created, the names it updated and the names already as the runway declares them.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3706.
 */

/** The monitors an apply created, updated and left alone, by `pronounceable_name`. */
export type UptimeApplyResult = {
  /** The monitors it created (or, in a dry run, would create): declared in the runway, missing in the account. */
  readonly created: readonly string[];
  /** The monitors it updated (or would update): in the account under the same name, with a changed definition. */
  readonly updated: readonly string[];
  /** The monitors already as the runway declares them; nothing was sent for these. */
  readonly unchanged: readonly string[];
};
