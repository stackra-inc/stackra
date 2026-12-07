/**
 * Stackra file contract:
 * Purpose: `MCP_COMMAND`, `stackra mcp`: serves the local developer MCP over stdio until the client disconnects or the
 *          run is interrupted (SIGINT, SIGTERM). Its command tools run through this CLI in-process with a capturing io
 *          (in a member's folder when the tool names one), so an assistant's `gen`, `validate`, `check` or `test`
 *          passes the same commands and gates as a person's. The CLI's own `tool` commands join the server's built-in
 *          tools: `doctor`, `explain`, `ls` and the read-only database inspections (`db_schema`, `db_query`,
 *          `db_migrations_status`). The `new` tool takes exactly the kinds `stackra new` lists (`newKinds()`, read
 *          from `NEW_COMMAND`'s usage), so `app:console` and every kind the CLI learns later reach it (STA-3659).
 * Boundary: standard output carries the MCP protocol only; command output is captured and returned as tool results.
 *           It serves with `STACKRA_ENVIRONMENT=dev` when the variable is unset or empty (the server itself takes
 *           unset as deployed and refuses writes); a value that is set passes through unchanged, so a deployed name
 *           still refuses.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode shares one core with the CLI; query the local database); R-29
 *                     (proxy the local Encore tools); STA-2873; STA-2906; STA-2891 (the `explain` tool); STA-3659
 *                     (`newKinds`).
 */
import { toolsOf } from "@stackra/console";
import { NodeProcessRunnerDriver } from "@stackra/console/node";
import { serveLocalMcp } from "@stackra/mcp/node";

import { DbMigrationsStatusCommand } from "#node/commands/db-migrations-status.command";
import { DbQueryCommand } from "#node/commands/db-query.command";
import { DbSchemaCommand } from "#node/commands/db-schema.command";
import { DoctorCommand } from "#node/commands/doctor.command";
import { ExplainCommand } from "#node/commands/explain.command";
import { LsCommand } from "#node/commands/ls.command";
import { captureIo } from "#node/functions/capture-io.function";
import { cliVersion } from "#node/functions/cli-version.function";
import { newKinds } from "#node/functions/new-kinds.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** The `stackra mcp` command definition. */
export const MCP_COMMAND: CliCommand = {
  name: "mcp",
  summary: "Serve the local developer MCP over stdio",
  usage: "stackra mcp",
  async run({ cwd, cli, signal }) {
    await serveLocalMcp({
      version: cliVersion(),
      root: cwd,
      // SIGTERM or SIGINT closes standard input, so the server ends with its signal instead of outliving it.
      ...(signal === undefined ? {} : { signal }),
      // The kinds of `stackra new`, from its own usage: the one list the tool's `kind` enum is built from.
      newKinds: newKinds(),
      // The launcher says it is local; the server never assumes it (fail closed).
      env: { ...process.env, STACKRA_ENVIRONMENT: process.env["STACKRA_ENVIRONMENT"] || "dev" },
      // The CLI's own tool commands, served from their definitions; one named like a built-in tool replaces it.
      tools: toolsOf(
        {
          name: "stackra",
          version: cliVersion(),
          commands: [
            DoctorCommand,
            ExplainCommand,
            LsCommand,
            DbSchemaCommand,
            DbQueryCommand,
            DbMigrationsStatusCommand,
          ],
        },
        { cwd, process: () => new NodeProcessRunnerDriver() },
      ),
      run: async (args, at) => {
        const { io, output } = captureIo();
        const exitCode = await cli(args, io, at);
        return { exitCode, output: output() };
      },
    });
    return 0;
  },
};
