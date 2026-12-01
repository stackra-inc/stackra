/**
 * Stackra file contract:
 * Purpose: `workflowHeartbeats(args)`, one Better Stack heartbeat per scheduled CI workflow the plan lists
 *          (`observability.heartbeats.workflows`): the workflow beats it after it passes, so a CI path that stops
 *          working (a secrets scope answering 403, a nightly run gone red, a `latest` that no longer installs) opens an
 *          incident that mails and pushes whoever is on call once `periodSeconds` plus `graceSeconds` pass without a
 *          beat (ADR 0185 decision 1). Returns each ping URL as a secret output keyed by the CI secret name that holds
 *          it, for the owner to store in that secret.
 * Boundary: declares Pulumi resources only. The ping URL is the credential that beats, so it is a secret output and is
 *           never printed or written here; the workflows read it by name through the secrets path (ADR 0525). These
 *           heartbeats watch our own CI, so they never appear on the public status page. The provider's API token
 *           (`better-uptime:apiToken`) is the owner's stack config.
 * Runtime: node
 * Governing contract: ADR 0184 (decision 4), ADR 0185 (decision 1), ADR 0173, ADR 0525. STA-2955. STA-1220 (the
 *                     return type is written out, so the declaration emit names the provider classes through the
 *                     package entry, not their `bin/` files).
 */
import * as pulumi from "@pulumi/pulumi";
import * as betterstack from "pulumi-better-uptime";

import type { ObservabilityPlan } from "#core/types/observability-plan.type";

/**
 * The CI heartbeats and their ping URLs.
 *
 * @param args - the project (prefixes each name) and the plan's workflow heartbeats.
 * @example
 * const { urls } = workflowHeartbeats({ project: "stackra", heartbeats: plan.workflowHeartbeats });
 * urls.HEARTBEAT_URL_CI_NIGHTLY; // secret Output<string>
 */
export function workflowHeartbeats(args: {
  readonly project: string;
  readonly heartbeats: ObservabilityPlan["workflowHeartbeats"];
}): {
  readonly heartbeats: betterstack.Heartbeat[];
  readonly urls: Record<string, pulumi.Output<string>>;
} {
  const urls: Record<string, pulumi.Output<string>> = {};
  const heartbeats = args.heartbeats.map(
    ({ name, workflow, periodSeconds, graceSeconds, secret }) => {
      // The plan refuses a name listed twice, so the resource name is unique.
      const heartbeat = new betterstack.Heartbeat(`heartbeat-ci.${name}`, {
        name: `${args.project} ci ${name} (${workflow})`,
        period: periodSeconds,
        grace: graceSeconds,
        email: true,
        push: true,
      });
      urls[secret] = pulumi.secret(heartbeat.url);
      return heartbeat;
    },
  );
  return { heartbeats, urls };
}
