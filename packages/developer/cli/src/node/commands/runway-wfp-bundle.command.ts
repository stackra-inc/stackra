/**
 * Stackra file contract:
 * Purpose: `RunwayWfpBundleCommand`, `stackra runway wfp:bundle --env <environment>`: builds a whole Stackra app as ONE
 *          Worker for the `cloudflare-wfp` destination (ADR 0542 amendment of 2026-12-08, STA-3622, plan item S12):
 *          gen exports every bundled service's Workers build, Runway merges their facts, writes the bundle entry
 *          (`createWorkerBundle` over each service's generated entry), the facts and an id-free build config under the
 *          host service's `.stackra/bundle/`, and wrangler bundles it into `dist/` with no upload. A host that uploads
 *          user Workers itself reads that folder; `stackra deploy` uploads it through the provider. Its `--json` data
 *          is the folder, the script name, the main module, the modules, the services and the secret names.
 * Boundary: registered on `stackra runway`'s console, because it needs gen, which Runway never imports. Needs no
 *           account, token or secret and sends nothing to Cloudflare; writes only under the services' `.stackra/`.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1 and 2, amendment of 2026-12-08); ADR 0529 (decision 4).
 */
import { Command, Option, UsageError, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { workspaceRoot } from "#node/functions/workspace-root.function";
import { wfpTargetOf } from "#node/runway-deploy/functions/wfp-target-of.function";

/** Builds the app's one-Worker bundle. */
export class RunwayWfpBundleCommand extends Command({
  name: "wfp:bundle",
  bin: true,
  description:
    "Build the app's services as one Workers for Platforms user Worker (entry, facts and modules), with no upload",
  examples: [
    "stackra runway wfp:bundle --env production",
    "stackra runway wfp:bundle --env staging --json",
  ],
}) {
  /** The environment whose `cloudflare-wfp` settings apply. */
  @Option({ description: "The runway environment that sends its services to cloudflare-wfp" })
  @Str
  env?: string;

  /** Builds the target; a test replaces it. */
  targetOf: typeof wfpTargetOf = wfpTargetOf;

  /**
   * Builds the bundle and resolves with its summary.
   *
   * @throws UsageError without `--env`.
   */
  async handle(io: CommandIo): Promise<Readonly<Record<string, unknown>>> {
    if (this.env === undefined)
      throw new UsageError(
        "--env is required",
        "Name the environment the bundle is for (production)",
      );
    const root = workspaceRoot(io.cwd);
    const { provider, target } = this.targetOf(root, this.env, {
      out: (text) => io.output.line(text.trimEnd()),
      err: (text) => io.output.warn(text.trimEnd()),
      inherit: false,
    });
    provider.log = (line) => io.output.line(line);
    const summary = await provider.bundle(target);
    io.output.success(
      `${summary.members.join(", ")} → ${summary.folder} (main ${summary.main}, ${summary.modules.length} modules)`,
    );
    return { environment: this.env, ...summary };
  }
}
