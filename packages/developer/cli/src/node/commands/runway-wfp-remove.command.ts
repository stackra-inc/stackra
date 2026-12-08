/**
 * Stackra file contract:
 * Purpose: `RunwayWfpRemoveCommand`, `stackra runway wfp:remove --env <environment> [--dry-run]`: removes the app's user
 *          Worker from its Workers for Platforms dispatch namespace (ADR 0542 amendment of 2026-12-08, STA-3622): the
 *          script the `cloudflare-wfp` settings name for the environment, with its bindings. `--dry-run` prints the
 *          script it would remove and calls nothing. Its `--json` data names the namespace, the script and whether
 *          one was removed.
 * Boundary: registered on `stackra runway`'s console beside `wfp:bundle`. The account and the token are read from this
 *           process's environment by the names the settings give (the token by its vault NAME, ADR 0173); nothing else
 *           is removed (no namespace, no database, no DNS). The guard asks the owner before an agent runs it outside a
 *           dry run, as every deploy command.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-08); ADR 0352 (decision 6); ADR 0173.
 */
import { Command, Option, UsageError, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { workspaceRoot } from "#node/functions/workspace-root.function";
import { wfpTargetOf } from "#node/runway-deploy/functions/wfp-target-of.function";

/** Removes the app's user Worker. */
export class RunwayWfpRemoveCommand extends Command({
  name: "wfp:remove",
  bin: true,
  description: "Remove the app's user Worker from its Workers for Platforms dispatch namespace",
  examples: [
    "stackra runway wfp:remove --env preview --dry-run",
    "stackra runway wfp:remove --env preview",
  ],
}) {
  /** The environment whose `cloudflare-wfp` script goes. */
  @Option({ description: "The runway environment whose user Worker is removed" })
  @Str
  env?: string;

  /** Print the script and remove nothing. */
  @Option({ description: "Print the script it would remove and call nothing" })
  dryRun = false;

  /** Builds the target; a test replaces it. */
  targetOf: typeof wfpTargetOf = wfpTargetOf;

  /**
   * Removes the script and resolves with what happened.
   *
   * @throws UsageError without `--env`.
   */
  async handle(io: CommandIo): Promise<Readonly<Record<string, unknown>>> {
    if (this.env === undefined)
      throw new UsageError(
        "--env is required",
        "Name the environment whose user Worker goes (preview)",
      );
    const root = workspaceRoot(io.cwd);
    const { provider, target } = this.targetOf(root, this.env, {
      out: (text) => io.output.line(text.trimEnd()),
      err: (text) => io.output.warn(text.trimEnd()),
      inherit: false,
    });
    provider.log = (line) => io.output.line(line);
    provider.dryRun = this.dryRun;
    const removed = await provider.remove(target);
    return { environment: this.env, dryRun: this.dryRun, removed };
  }
}
