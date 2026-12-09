/**
 * Stackra file contract:
 * Purpose: `applyUptimeMonitors({ token, specs, dryRun })`, the API fallback for the uptime monitors (STA-3706): the
 *          account ends up with one monitor per spec, as `uptimeMonitorSpec` built it from the runway's
 *          `observability.uptime`. A monitor is matched by its `pronounceable_name`; a missing one is created, one whose
 *          fields differ from the spec is updated with the whole spec, and one that matches is left alone. The Better
 *          Stack MCP tools failed to load at Tanel's launch and nothing else could create the monitors; this path and
 *          the MCP path apply the same spec, so the result is the same.
 * Boundary: creates and updates only, never deletes: a monitor the runway no longer lists is left for a person to
 *           remove (it may be someone's own). `dryRun` reads the account and returns what it would do, writing
 *           nothing. The token comes from the caller (the vault, through the environment), never from a file.
 * Runtime: node
 * Governing contract: ADR 0185 (decision 1); ADR 0184; STA-3706.
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: outbound calls are timed).
 */
import { isDeepStrictEqual } from "node:util";

import type { Duration } from "@stackra/contracts";

import type { UptimeMonitorSpec } from "#core/types/uptime-monitor-spec.type";
import { uptimeApi } from "#node/functions/uptime-api.function";
import type { UptimeApplyResult } from "#node/types/uptime-apply-result.type";

/**
 * Makes the account's monitors match `specs`.
 *
 * @param options - the API token, the specs, whether to only report, the time each call is given
 *                  (`InfraObservabilityConfig.uptimeTimeout`) and, for a test, a fetch.
 * @returns the names created, updated and already matching.
 * @throws UptimeApiError when the API refuses a call.
 * @example
 * const specs = plan.uptime.map((target) => uptimeMonitorSpec(plan.project, target));
 * await applyUptimeMonitors({ token: process.env.BETTERSTACK_UPTIME_API_TOKEN ?? "", specs });
 */
export async function applyUptimeMonitors(options: {
  readonly token: string;
  readonly specs: readonly UptimeMonitorSpec[];
  readonly dryRun?: boolean;
  readonly timeout?: Duration;
  readonly fetch?: typeof fetch;
}): Promise<UptimeApplyResult> {
  const api = uptimeApi(options.token, options.fetch, options.timeout);
  const existing = new Map(
    (await api.list()).map((monitor) => [
      String(monitor.attributes["pronounceable_name"]),
      monitor,
    ]),
  );
  const created: string[] = [];
  const updated: string[] = [];
  const unchanged: string[] = [];
  for (const spec of options.specs) {
    const found = existing.get(spec.pronounceable_name);
    if (found === undefined) {
      if (options.dryRun !== true) await api.create(spec);
      created.push(spec.pronounceable_name);
      continue;
    }
    // Every field the spec sets must read back the same; fields the spec leaves out are the account's own.
    const same = Object.entries(spec).every(([field, value]) =>
      isDeepStrictEqual(found.attributes[field], value),
    );
    if (same) {
      unchanged.push(spec.pronounceable_name);
      continue;
    }
    if (options.dryRun !== true) await api.update(found.id, spec);
    updated.push(spec.pronounceable_name);
  }
  return { created, updated, unchanged };
}
