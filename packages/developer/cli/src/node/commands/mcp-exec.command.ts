/**
 * Stackra file contract:
 * Purpose: `McpExecCommand`, `stackra mcp exec [--env NAME[,NAME…]] -- <command> [args…]`: starts an MCP server with
 *          its secrets in its environment (each `--env` name decrypted by `sops exec-env` from the local secrets
 *          clone; a `$NAME` in the arguments is refused, so no value sits on argv); its exit code is the server's. The
 *          body is `MCP_EXEC_COMMAND`, unchanged; every option it reads is a field here.
 * Boundary: no value passes through this process, its output or its arguments.
 * Runtime: node
 * Governing contract: ADR 0173; ADR 0257; ADR 0282 (decision 3); ADR 0525; ADR 0506; ADR 0500 (decision 7); STA-2883;
 *                     STA-1617 (`--env`).
 */
import { Argument, Command, Option, type CommandIo } from "@stackra/console";
import { List, Str } from "@stackra/validation";

import { MCP_EXEC_COMMAND } from "#node/constants/mcp-exec-command.constant";
import { runBody } from "#node/functions/run-body.function";
import type { CliCommand } from "#node/types/cli-command.type";

/** Starts an MCP server with its secrets. */
export class McpExecCommand extends Command({
  name: "mcp:exec",
  description: MCP_EXEC_COMMAND.summary,
  bin: true,
  examples: ["stackra mcp exec --env ACME_TOKEN -- npx -y @acme/mcp-server"],
}) {
  /** The body it runs, unchanged; every option the body reads is a field here. */
  static readonly body: CliCommand = MCP_EXEC_COMMAND;

  /**
   * The secrets the server reads from its environment, comma-separated. Optional: a server that needs no secret runs
   * without `--env`; the body refuses only an `--env` given with an empty value (F-22 of the 0.34.0 CLI test matrix).
   */
  @Option({
    description:
      "The secrets the server reads from its environment: NAME[,NAME…] (optional; leave it out for none)",
  })
  @Str
  env?: string;

  /** The server command and its arguments, after -- */
  @Argument({ description: "The server command and its arguments, after --" })
  @List
  command: string[] = [];

  /** Runs the server; the exit code is its own. */
  handle(io: CommandIo): Promise<number> {
    return runBody(io, MCP_EXEC_COMMAND, { values: { env: this.env }, rest: this.command });
  }
}
