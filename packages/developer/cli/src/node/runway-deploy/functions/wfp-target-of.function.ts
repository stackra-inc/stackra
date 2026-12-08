/**
 * Stackra file contract:
 * Purpose: `wfpTargetOf(cwd, environment, io)`, the `cloudflare-wfp` deploy target of `environment` in the root
 *          `runway.yaml` at `cwd` and the provider that serves it (`CloudflareWfpProviderDriver` with gen's exporter
 *          injected, its lines to `io`), for `stackra runway wfp:bundle` and `wfp:remove` (ADR 0542 amendment of
 *          2026-12-08, STA-3622).
 * Boundary: reads the root runway file; builds the provider and changes nothing. The provider reads ids, the account,
 *           the token and secrets from this process's environment by the names the settings give, only when a
 *           command asks it to reach Cloudflare.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 2, amendment of 2026-12-08); ADR 0352 (decision 1).
 */
import { join } from "node:path";

import { deployTargets } from "@stackra/runway";
import type { DeployTarget, RunwayEnvironment } from "@stackra/runway";
import { CloudflareWfpProviderDriver, readRunway } from "@stackra/runway/node";

import { genWorkerExporter } from "#node/runway-deploy/functions/gen-worker-exporter.function";
import type { CliIo } from "#node/types/cli-io.type";

/** The destination these commands serve. */
const WFP = "cloudflare-wfp";

/**
 * The `cloudflare-wfp` target of `environment` and its provider.
 *
 * @param cwd - the repository root holding `runway.yaml`.
 * @param environment - the runway environment (`production`).
 * @param io - where gen's lines go.
 * @throws Error when the environment sends no kind to `cloudflare-wfp`.
 * @example
 * const { provider, target } = wfpTargetOf(root, "production", io);
 * await provider.bundle(target);
 */
export function wfpTargetOf(
  cwd: string,
  environment: string,
  io: CliIo,
): { readonly provider: CloudflareWfpProviderDriver; readonly target: DeployTarget } {
  const root = readRunway(join(cwd, "runway.yaml"), "root");
  const target = deployTargets(root, environment as RunwayEnvironment).find(
    (candidate) => candidate.destination === WFP,
  );
  if (target === undefined)
    throw new Error(
      `environments.${environment} sends nothing to ${WFP}: set its destinations.services to ${WFP} in runway.yaml`,
    );
  const provider = Object.assign(new CloudflareWfpProviderDriver(), {
    root: cwd,
    exportWorker: genWorkerExporter(io),
  });
  return { provider, target };
}
