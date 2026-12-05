/**
 * Stackra file contract:
 * Purpose: `genMemberOutcome(memberRoot, base)`, one in-process `stackra gen` run over one member as a command outcome
 *          (exit code and captured output): how `stackra make` and the `generate_*` tools of `stackra mcp` run gen
 *          after a generator wrote into a service, through the same `runGen` the `gen` command uses.
 * Boundary: gen writes only under the member root; nothing is printed here, the output is captured and returned.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode shares one core with the CLI); ADR 0294 (decision 22); STA-3294
 *                     question 7 (run gen for the member and return its result).
 */
import { existsSync, realpathSync } from "node:fs";

import type { CommandOutcome } from "@stackra/mcp/node";

import { captureIo } from "#node/functions/capture-io.function";
import { runGen } from "#node/functions/run-gen.function";

/**
 * The outcome of gen over `memberRoot`.
 *
 * @param memberRoot - the member's root.
 * @param base - the folder printed paths are relative to (the repository root).
 * @example
 * const { exitCode, output } = await genMemberOutcome("/repo/services/example", "/repo");
 */
export async function genMemberOutcome(memberRoot: string, base: string): Promise<CommandOutcome> {
  const { io, output } = captureIo();
  try {
    // Real paths on both sides, so the printed paths stay short when a folder above is a link (macOS /var).
    const clean = await runGen(
      memberRoot,
      { base: existsSync(base) ? realpathSync(base) : base },
      io,
    );
    return { exitCode: clean ? 0 : 1, output: output() };
  } catch (error) {
    // gen throws when it cannot read the member's package.json, tsconfig or a dependency manifest.
    return { exitCode: 1, output: `${output()}gen: ${(error as Error).message}\n` };
  }
}
