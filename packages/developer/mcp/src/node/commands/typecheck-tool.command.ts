/**
 * Stackra file contract:
 * Purpose: `TypecheckToolCommand`, the `typecheck` tool of the local MCP: runs `stackra typecheck` (gen first, then the
 *          member's type check; every member through Turborepo at the root) and returns the run with each TypeScript
 *          diagnostic (file, line, column, code, message) read from its output.
 * Boundary: runs through the CLI runner only; it writes what gen writes and the tool's log, nothing else.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: run and explain failures); STA-2873; STA-2886.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { MEMBER_OPTION } from "#node/constants/member-option.constant";
import { runDiagnosticsTool } from "#node/functions/run-diagnostics-tool.function";
import type { DevToolHost } from "#core/ports/dev-tool-host.port";

/** Runs `stackra typecheck` as a tool. */
export class TypecheckToolCommand extends Command({
  name: "typecheck",
  description:
    "Run `stackra typecheck` (gen, then the type check) for the repository or one member; returns each diagnostic",
  bin: true,
  // It writes what gen writes, destroys nothing someone wrote, and a second run changes nothing more.
  tool: { readOnly: false, destructive: false, idempotent: true },
}) {
  /** The member to run in; every member when absent. */
  @Option(MEMBER_OPTION)
  @Str
  member?: string;

  /** Built with the server's runner and environment; without them when the kernel builds it to read its fields. */
  constructor(private readonly host?: DevToolHost) {
    super();
  }

  /** Runs `stackra typecheck` and reads its findings. */
  handle(io: CommandIo): Promise<number> {
    return runDiagnosticsTool(io, "typecheck", this.host, this.member);
  }
}
