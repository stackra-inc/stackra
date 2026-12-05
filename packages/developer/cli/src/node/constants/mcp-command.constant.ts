/**
 * Stackra file contract:
 * Purpose: `MCP_COMMAND`, `stackra mcp`: serves the local developer MCP over stdio until the client disconnects. Its
 *          command tools run through this CLI in-process with a capturing io, so an assistant's `gen`, `validate` or
 *          `verify` passes the same commands and gates as a person's.
 *          It also hands the server gen's published refusal catalogue, served offline by `refusal_explain` and the
 *          `stackra://refusals` resources (STA-3294 question 8), and gives the `generate_*` tools gen's table naming and
 *          an in-process gen run over the member they wrote into, as `stackra make` does (STA-3294 question 7).
 * Boundary: standard output carries the MCP protocol only; command output is captured and returned as tool results.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode shares one core with the CLI); R-29 (proxy the local Encore
 *                     tools).
 */
import { toolsOf } from "@stackra/console";
import { NodeProcessRunnerDriver } from "@stackra/console/node";
import { refusalDocument, tableName } from "@stackra/gen";
import { serveLocalMcp } from "@stackra/mcp/node";

import { DoctorCommand } from "#node/commands/doctor.command";
import { captureIo } from "#node/functions/capture-io.function";
import { cliVersion } from "#node/functions/cli-version.function";
import { genMemberOutcome } from "#node/functions/gen-member-outcome.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The `stackra mcp` command definition. */
export const MCP_COMMAND: CliCommand = {
  name: "mcp",
  summary: "Serve the local developer MCP over stdio",
  usage: "stackra mcp",
  async run({ cwd, cli }) {
    await serveLocalMcp({
      version: cliVersion(),
      root: cwd,
      // A converted command is served from its own definition; the rest stay on LOCAL_TOOLS until they are converted.
      tools: toolsOf(
        { name: "stackra", version: cliVersion(), commands: [DoctorCommand] },
        { cwd, process: () => new NodeProcessRunnerDriver() },
      ),
      // The catalogue in memory, the same rows as @stackra/gen/refusals.json: offline and read-only.
      refusals: refusalDocument().refusals,
      // The generators share `stackra make`'s implementation: gen's table naming and gen run in-process per member.
      tableName,
      gen: (memberRoot) => genMemberOutcome(memberRoot, cwd),
      run: async (args) => {
        const { io, output } = captureIo();
        const exitCode = await cli(args, io);
        return { exitCode, output: output() };
      },
    });
    return 0;
  },
};
