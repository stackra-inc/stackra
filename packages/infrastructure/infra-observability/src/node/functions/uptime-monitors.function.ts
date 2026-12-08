/**
 * Stackra file contract:
 * Purpose: `uptimeMonitors(args)`, one Better Stack uptime monitor per planned public URL (`observability.uptime`):
 *          Better Stack requests the URL every `checkFrequencySeconds` from outside and, when it stops answering 2xx
 *          (or one of `expectedStatusCodes`, or a body without its `keyword`), opens an incident that mails and pushes
 *          whoever is on call (ADR 0185 decision 1). A target naming a `package` becomes a scripted check that installs
 *          the package's `latest` from the registry at its URL (`installPathScript`). The guard against a Worker or
 *          host that is down, or up but unable to serve, while nothing inside it can report.
 * Boundary: declares Pulumi resources only, each from `uptimeMonitorSpec`, the definition the API fallback
 *           (`stackra-uptime`, STA-3706) and the MCP path apply too. Every URL and interval is the runway's; nothing is
 *           typed here. The provider's API token (`better-uptime:apiToken`) is the owner's stack config.
 * Runtime: node
 * Governing contract: ADR 0185 (decision 1: Better Stack runs on-call), ADR 0184, ADR 0453 (the registry every buyer
 *                     installs from). STA-1573, STA-2955. STA-1220 (the return type is written out, so the declaration emit
 *                     names the provider classes through the package entry, not their `bin/` files).
 */
import * as betterstack from "pulumi-better-uptime";

import { uptimeMonitorSpec } from "#core/functions/uptime-monitor-spec.function";
import type { ObservabilityPlan } from "#core/types/observability-plan.type";
import type { UptimeMonitorSpec } from "#core/types/uptime-monitor-spec.type";

/**
 * The provider's arguments for `spec`: the same fields, in the provider's camelCase. The spec is the one definition
 * the API fallback (`applyUptimeMonitors`) and the MCP path apply too (STA-3706).
 */
function argsOf(spec: UptimeMonitorSpec): betterstack.MonitorArgs {
  return {
    pronounceableName: spec.pronounceable_name,
    url: spec.url,
    checkFrequency: spec.check_frequency,
    monitorType: spec.monitor_type,
    ...(spec.expected_status_codes === undefined
      ? {}
      : { expectedStatusCodes: [...spec.expected_status_codes] }),
    ...(spec.required_keyword === undefined ? {} : { requiredKeyword: spec.required_keyword }),
    ...(spec.scenario_name === undefined ? {} : { scenarioName: spec.scenario_name }),
    ...(spec.playwright_script === undefined ? {} : { playwrightScript: spec.playwright_script }),
    email: spec.email,
    push: spec.push,
  };
}

/**
 * The uptime monitors, in the plan's order.
 *
 * @param args - the project (prefixes each name) and the plan's uptime targets.
 * @example
 * const { monitors } = uptimeMonitors({ project: "stackra", uptime: plan.uptime });
 */
export function uptimeMonitors(args: {
  readonly project: string;
  readonly uptime: ObservabilityPlan["uptime"];
}): { readonly monitors: betterstack.Monitor[] } {
  const monitors = args.uptime.map(
    (target) =>
      // Dots never occur in an environment or an uptime name, so the resource name is unique.
      new betterstack.Monitor(
        `uptime-${target.environment}.${target.name}`,
        argsOf(uptimeMonitorSpec(args.project, target)),
      ),
  );
  return { monitors };
}
