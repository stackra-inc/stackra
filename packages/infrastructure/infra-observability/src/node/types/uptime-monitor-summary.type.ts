/**
 * Stackra file contract:
 * Purpose: `UptimeMonitorSummary`, one monitor of the account as `listUptimeMonitors` reports it: its id, name, URL,
 *          type and current status (`up`, `down`, `paused`, `pending`, `maintenance`, `validating`).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3706.
 */

/** One monitor in the account. */
export type UptimeMonitorSummary = {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly type: string;
  readonly status: string;
};
