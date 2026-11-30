/**
 * Stackra file contract:
 * Purpose: `uptimeMonitors(args)`, one Better Stack uptime monitor per planned public URL (`observability.uptime`):
 *          Better Stack requests the URL every `checkFrequencySeconds` from outside and, when it stops answering 2xx
 *          (or one of `expectedStatusCodes`, or a body without its `keyword`), opens an incident that mails and pushes
 *          whoever is on call (ADR 0185 decision 1). A target naming a `package` becomes a scripted check that installs
 *          the package's `latest` from the registry at its URL (`installPathScript`). The guard against a Worker or
 *          host that is down, or up but unable to serve, while nothing inside it can report.
 * Boundary: declares Pulumi resources only. Every URL and interval is the runway's; nothing is typed here. The
 *           provider's API token (`better-uptime:apiToken`) is the owner's stack config.
 * Runtime: node
 * Governing contract: ADR 0185 (decision 1: Better Stack runs on-call), ADR 0184, ADR 0453 (the registry every buyer
 *                     installs from). STA-1573, STA-2955. STA-1220 (the return type is written out, so the declaration emit
 *                     names the provider classes through the package entry, not their `bin/` files).
 */
import * as betterstack from "pulumi-better-uptime";

import { installPathScript } from "#core/functions/install-path-script.function";
import type { ObservabilityPlan } from "#core/types/observability-plan.type";

type Target = ObservabilityPlan["uptime"][number];

/** How Better Stack checks `target`: one of a plain status, expected codes, a keyword or the install scenario. */
function checkOf(project: string, target: Target): betterstack.MonitorArgs {
  const { environment, name, url, expectedStatusCodes, keyword } = target;
  if (target.package !== null)
    return {
      monitorType: "playwright",
      scenarioName: `${project} ${environment} ${name}`,
      playwrightScript: installPathScript(url, target.package),
    };
  if (keyword !== null) return { monitorType: "keyword", requiredKeyword: keyword };
  if (expectedStatusCodes !== null)
    return { monitorType: "expected_status_code", expectedStatusCodes: [...expectedStatusCodes] };
  return { monitorType: "status" };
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
      new betterstack.Monitor(`uptime-${target.environment}.${target.name}`, {
        pronounceableName: `${args.project} ${target.environment} ${target.name}`,
        url: target.url,
        checkFrequency: target.checkFrequencySeconds,
        ...checkOf(args.project, target),
        email: true,
        push: true,
      }),
  );
  return { monitors };
}
