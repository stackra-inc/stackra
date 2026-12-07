/**
 * Stackra file contract:
 * Purpose: `SpecGateCommand`, `stackra spec gate …`, retired: it accepts every argument and option the spec gate
 *          took, prints `SPEC_RETIRED_NOTICE` to stderr (and, in GitHub Actions, as a warning annotation:
 *          `writeSpecRetired`) and exits 0, so a repository whose CI still calls it keeps passing for one release while
 *          it removes the call. The exit code 0 is deliberate (the owner's ruling below), and the notice and the
 *          annotation say so, so the green run is never silent. Hidden from the command list.
 * Boundary: prints one line (two in GitHub Actions); reads no spec, test or git state and writes nothing. Removed after
 *           0.34.0.
 * Runtime: node
 * Governing contract: the owner's ruling of 2026-12-04 that Flow and the spec gate are retired (loop 1 amendment, item
 *                     A4; supersedes ADR 0502 and the gate part of ADR 0536); a removed command keeps its old call
 *                     working for one release.
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { writeSpecRetired } from "#node/functions/write-spec-retired.function";

/** The retired spec gate: a notice and exit 0. */
export class SpecGateCommand extends Command({
  name: "spec:gate",
  description: "Retired in 0.34.0: prints a notice and checks nothing",
  hidden: true,
  bin: true,
}) {
  // The arguments and options are the old gate's, unchanged, so every old call still parses instead of failing.

  /** The old gate mode; ignored. */
  @Argument({
    description: "Ignored (the old gate mode)",
    choices: ["ci", "check", "tasks", "plan", "lane", "branch", "dir"],
  })
  mode!: string;

  /** The old spec folder or file; ignored. */
  @Argument({
    description: "Ignored (the old spec folder or file)",
    optional: true,
  })
  target?: string;

  /** The old diff base; ignored. */
  @Option({
    description: "Ignored",
  })
  @Str
  base?: string;

  /** The old issue key; ignored. */
  @Option({
    description: "Ignored",
  })
  @Str
  key?: string;

  /** The old folder slug; ignored. */
  @Option({
    description: "Ignored",
  })
  @Str
  slug?: string;

  /** Prints the retirement notice; returns 0 on purpose (one release of grace, loop 1 amendment item A4). */
  handle(io: CommandIo): number {
    writeSpecRetired(io, "spec gate");
    return 0;
  }
}
