/**
 * Stackra file contract:
 * Purpose: `SpecGateCommand`, `stackra spec gate <ci|check|tasks|plan|lane|branch|dir> [target] [--base ref] [--key k]
 *          [--slug s]`: the spec gate of ADR 0502 over `.agents/specs` (replacing `fflow gate`, same rules): `ci` checks
 *          the agent files and every spec folder changed since the base; the other modes check one folder, a tasks
 *          file, a spec's questionnaire, the lane, the branch name, or print the branch's spec folder. Problems go to
 *          stderr; exit 0 clean, 1 on a problem, 2 on a usage error.
 * Boundary: the work is `runSpecGate` (@stackra/agents); reads specs, tests and git, never writes or calls a tracker.
 * Runtime: node
 * Governing contract: ADR 0502 (gate behaviour unchanged); ADR 0120.
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { runSpecGate } from "@stackra/agents/node";

/** Runs the spec gate. */
export class SpecGateCommand extends Command({
  name: "spec:gate",
  description: "Hold the specs a branch changes to their stage (ADR 0502)",
  bin: true,
}) {
  /** The gate mode to run. */
  @Argument({
    description: "ci, check <dir>, tasks <tasks.md>, plan <spec.md>, lane, branch or dir",
    choices: ["ci", "check", "tasks", "plan", "lane", "branch", "dir"],
  })
  mode!: string;

  /** The folder or file the mode reads. */
  @Argument({
    description: "The spec folder (check) or file (tasks, plan)",
    optional: true,
  })
  target?: string;

  /** The ref the diff starts from. */
  @Option({ description: "The ref the diff starts from (default: origin/main)" })
  @Str
  base?: string;

  /** The issue key, for `dir`. */
  @Option({ description: "The issue key (dir)" })
  @Str
  key?: string;

  /** The new folder's slug, for `dir`. */
  @Option({ description: "The new folder's kebab-case slug (dir)" })
  @Str
  slug?: string;

  /** Runs the mode; returns its exit code. */
  handle(io: CommandIo): number {
    return runSpecGate(
      [
        this.mode,
        ...(this.target === undefined ? [] : [this.target]),
        ...(this.base === undefined ? [] : [`--base=${this.base}`]),
        ...(this.key === undefined ? [] : ["--key", this.key]),
        ...(this.slug === undefined ? [] : ["--slug", this.slug]),
      ],
      {
        root: io.cwd,
        env: process.env,
        out: (line) => io.stdout.write(`${line}\n`),
        err: (line) => io.stderr.write(`${line}\n`),
      },
    );
  }
}
