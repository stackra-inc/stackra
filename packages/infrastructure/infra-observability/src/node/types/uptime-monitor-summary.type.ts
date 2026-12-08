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
  /** The monitor's Better Stack id. */
  readonly id: string;
  /** Its name (`pronounceable_name`), `<project> <environment> <name>` for one the runway declares. */
  readonly name: string;
  /** The URL it checks. */
  readonly url: string;
  /** The monitor type (`status`, `keyword`, `expected_status_code`). */
  readonly type: string;
  /** Its current status: `up`, `down`, `paused`, `pending`, `maintenance` or `validating`. */
  readonly status: string;
};
