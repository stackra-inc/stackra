/**
 * Stackra file contract:
 * Purpose: `SpecTraceCommand`, `stackra spec trace …`, retired: it accepts every argument and option the spec trace
 *          took, prints `SPEC_RETIRED_NOTICE` to stderr (and, in GitHub Actions, as a warning annotation:
 *          `writeSpecRetired`) and exits 0, so a repository whose CI still calls it keeps passing for one release while
 *          it removes the call. The exit code 0 is deliberate (the owner's ruling below), and the notice and the
 *          annotation say so, so the green run is never silent. Hidden from the command list.
 * Boundary: prints one line (two in GitHub Actions); reads no spec, test or git state and writes nothing. Removed after
 *           0.34.0.
 * Runtime: node
 * Governing contract: the owner's ruling of 2026-12-04 that Flow and the spec gate are retired (loop 1 amendment, item
 *                     A4; supersedes the trace part of ADR 0536); a removed command keeps its old call working for one
 *                     release.
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { writeSpecRetired } from "#node/functions/write-spec-retired.function";

/** The retired spec trace: a notice and exit 0. */
export class SpecTraceCommand extends Command({
  name: "spec:trace",
  description: "Retired in 0.34.0: prints a notice and checks nothing",
  hidden: true,
  bin: true,
}) {
  // The arguments and options are the old trace's, unchanged, so every old call still parses instead of failing.

  /** The old trace mode; ignored. */
  @Argument({
    description: "Ignored (the old trace mode)",
    choices: ["ci", "trace", "drift"],
  })
  mode!: string;

  /** The old spec folder; ignored. */
  @Argument({
    description: "Ignored (the old spec folder)",
    optional: true,
  })
  dir?: string;

  /** The old diff base; ignored. */
  @Option({
    description: "Ignored",
  })
  @Str
  base?: string;

  /** The old JSON switch; ignored. */
  @Option({
    description: "Ignored",
  })
  matrix?: boolean;

  /** Prints the retirement notice; returns 0 on purpose (one release of grace, loop 1 amendment item A4). */
  handle(io: CommandIo): number {
    writeSpecRetired(io, "spec trace");
    return 0;
  }
}
