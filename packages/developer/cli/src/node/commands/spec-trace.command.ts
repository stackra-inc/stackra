/**
 * Stackra file contract:
 * Purpose: `SpecTraceCommand`, `stackra spec trace <ci|trace|drift> [dir] [--base ref] [--matrix]`: the spec trace
 *          (replacing `fflow trace`, same rules): `ci` checks drift for every changed spec at Implementing or later and,
 *          at Done, contract drift and `@covers` traceability; `trace` prints one folder's matrix (`--matrix` as JSON);
 *          `drift` checks one folder against the diff. Exit 0 clean, 1 on a problem, 2 on a usage error.
 * Boundary: the work is `runSpecTrace` (@stackra/agents); reads specs, tests and git, never writes.
 * Runtime: node
 * Governing contract: ADR 0120; ADR 0502.
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { runSpecTrace } from "@stackra/agents/node";

/** Runs the spec trace. */
export class SpecTraceCommand extends Command({
  name: "spec:trace",
  description: "Trace specs to tasks and @covers tests, and check them against the diff",
  bin: true,
}) {
  /** The trace mode to run. */
  @Argument({
    description: "ci, trace <dir> or drift <dir>",
    choices: ["ci", "trace", "drift"],
  })
  mode!: string;

  /** The spec folder. */
  @Argument({
    description: "The spec folder (trace, drift)",
    optional: true,
  })
  dir?: string;

  /** The ref the diff starts from. */
  @Option({ description: "The ref the diff starts from (default: origin/main)" })
  @Str
  base?: string;

  /** Print the matrix as JSON. */
  @Option({ description: "Print the trace matrix as JSON (trace)" })
  matrix?: boolean;

  /** Runs the mode; returns its exit code. */
  handle(io: CommandIo): number {
    return runSpecTrace(
      [
        this.mode,
        ...(this.dir === undefined ? [] : [this.dir]),
        ...(this.base === undefined ? [] : [`--base=${this.base}`]),
        ...(this.matrix === true ? ["--json"] : []),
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
