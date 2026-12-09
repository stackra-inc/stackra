/**
 * Stackra file contract:
 * Purpose: `listUptimeMonitors({ token })`, every uptime monitor of the Better Stack account with its current status,
 *          through the Uptime API: the check half of the API fallback for when the Better Stack MCP tools do not load
 *          (STA-3706).
 * Boundary: reads only; one or more GET calls through `uptimeApi`.
 * Runtime: node
 * Governing contract: ADR 0185 (decision 1); STA-3706.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: outbound calls are timed).
 */
import type { Duration } from "@stackra/contracts";

import { uptimeApi } from "#node/functions/uptime-api.function";
import type { UptimeMonitorSummary } from "#node/types/uptime-monitor-summary.type";

/** A field as text, or an empty string. */
const text = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * The account's monitors, sorted by name.
 *
 * @param options - the API token, the time each call is given (`InfraObservabilityConfig.uptimeTimeout`) and, for a
 *                  test, a fetch.
 * @returns one summary per monitor.
 * @example
 * for (const monitor of await listUptimeMonitors({ token })) console.log(monitor.status, monitor.name);
 */
export async function listUptimeMonitors(options: {
  readonly token: string;
  readonly timeout?: Duration;
  readonly fetch?: typeof fetch;
}): Promise<UptimeMonitorSummary[]> {
  const monitors = await uptimeApi(options.token, options.fetch, options.timeout).list();
  return monitors
    .map((monitor) => ({
      id: monitor.id,
      name: text(monitor.attributes["pronounceable_name"]),
      url: text(monitor.attributes["url"]),
      type: text(monitor.attributes["monitor_type"]),
      status: text(monitor.attributes["status"]),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name));
}
