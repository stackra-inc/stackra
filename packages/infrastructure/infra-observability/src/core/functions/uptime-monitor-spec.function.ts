/**
 * Stackra file contract:
 * Purpose: `uptimeMonitorSpec(project, target)`, the Better Stack monitor for one planned public URL
 *          (`observability.uptime`): named `<project> <environment> <name>`, requested every `checkFrequencySeconds`
 *          from outside, up on any 2xx, on one of `expectedStatusCodes`, on a body holding `keyword`, or (with
 *          `package`) when a scripted check installs the package's `latest` from the registry at the URL
 *          (`installPathScript`); a miss mails and pushes whoever is on call (ADR 0185 decision 1). The Pulumi
 *          program, the API fallback and an agent's MCP tools all apply this result, so a monitor is the same whichever
 *          path made it (STA-3706).
 * Boundary: pure: the project and one target of `ObservabilityPlan["uptime"]` in, a `UptimeMonitorSpec` out. Every
 *           URL and interval is the runway's; nothing is typed here.
 * Runtime: isomorphic
 * Governing contract: ADR 0185 (decision 1), ADR 0184, ADR 0453 (the registry every buyer installs from); STA-1573;
 *                     STA-2955; STA-3706.
 */
import { installPathScript } from "#core/functions/install-path-script.function";
import type { ObservabilityPlan } from "#core/types/observability-plan.type";
import type { UptimeMonitorSpec } from "#core/types/uptime-monitor-spec.type";

/**
 * The monitor for `target`.
 *
 * @param project - the root runway's `project`, which prefixes the name.
 * @param target - one planned uptime target.
 * @returns the monitor as the Better Stack Uptime API takes it.
 * @example
 * uptimeMonitorSpec("tanel", { environment: "production", name: "site", url: "https://tanel.app", checkFrequencySeconds: 60,
 *   expectedStatusCodes: null, keyword: null, package: null });
 * // { pronounceable_name: "tanel production site", url: "https://tanel.app", check_frequency: 60, monitor_type: "status", email: true, push: true }
 */
export function uptimeMonitorSpec(
  project: string,
  target: ObservabilityPlan["uptime"][number],
): UptimeMonitorSpec {
  const { environment, name, url, expectedStatusCodes, keyword } = target;
  const base = {
    pronounceable_name: `${project} ${environment} ${name}`,
    url,
    check_frequency: target.checkFrequencySeconds,
    email: true,
    push: true,
  } as const;
  if (target.package !== null)
    return {
      ...base,
      monitor_type: "playwright",
      scenario_name: `${project} ${environment} ${name}`,
      playwright_script: installPathScript(url, target.package),
    };
  if (keyword !== null) return { ...base, monitor_type: "keyword", required_keyword: keyword };
  if (expectedStatusCodes !== null)
    return {
      ...base,
      monitor_type: "expected_status_code",
      expected_status_codes: [...expectedStatusCodes],
    };
  return { ...base, monitor_type: "status" };
}
