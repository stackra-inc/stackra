/**
 * Stackra file contract:
 * Purpose: `UptimeMonitorSpec`, one Better Stack uptime monitor as the Uptime API (`/api/v2/monitors`) takes it, with
 *          the API's own snake_case field names. It is the one definition of a monitor: the Pulumi program
 *          (`uptimeMonitors`), the API fallback (`applyUptimeMonitors`, the `stackra-uptime` binary) and an agent's
 *          MCP tools all apply this shape, so a monitor is the same whichever path made it (STA-3706).
 * Boundary: type only; pure data.
 * Runtime: isomorphic
 * Governing contract: ADR 0185 (decision 1: Better Stack runs on-call); ADR 0184; STA-3706.
 */

/** A Better Stack uptime monitor, as the Uptime API takes it. */
export type UptimeMonitorSpec = {
  /** `<project> <environment> <name>`: unique per project, and the key the API fallback matches existing monitors by. */
  readonly pronounceable_name: string;
  /** The public URL probed from outside. */
  readonly url: string;
  /** Seconds between checks. */
  readonly check_frequency: number;
  /** `status` (any 2xx), `expected_status_code`, `keyword` or `playwright` (the registry install scenario). */
  readonly monitor_type: "status" | "expected_status_code" | "keyword" | "playwright";
  /** The codes that mean up, for `expected_status_code`. */
  readonly expected_status_codes?: readonly number[];
  /** Text the body must hold, for `keyword`. */
  readonly required_keyword?: string;
  /** The scenario's name, for `playwright`. */
  readonly scenario_name?: string;
  /** The scenario's script, for `playwright`. */
  readonly playwright_script?: string;
  /** A miss mails whoever is on call. */
  readonly email: true;
  /** A miss pushes to whoever is on call. */
  readonly push: true;
};
