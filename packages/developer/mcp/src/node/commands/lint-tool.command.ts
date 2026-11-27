/**
 * Stackra file contract:
 * Purpose: `LintToolCommand`, the `lint` tool of the local MCP: runs `stackra lint` (oxlint; a docs app builds its site
 *          first) for the repository or one member and returns the run with each finding (file, line, column, rule,
 *          message, severity) read from its output.
 * Boundary: runs through the CLI runner only and never fixes: no `--fix` reaches the linter. Not read-only, because a
 *           docs app's lint regenerates and builds its site.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: run and explain failures); STA-2873; STA-2886.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { MEMBER_OPTION } from "#node/constants/member-option.constant";
import { RUNNER_TOOL_HINTS } from "#node/constants/runner-tool-hints.constant";
import { runDiagnosticsTool } from "#node/functions/run-diagnostics-tool.function";
import type { DevToolHost } from "#core/ports/dev-tool-host.port";

/** Runs `stackra lint` as a tool. */
export class LintToolCommand extends Command({
  name: "lint",
  description:
    "Run `stackra lint` (oxlint, no fixes) for the repository or one member; returns each finding",
  bin: true,
  tool: RUNNER_TOOL_HINTS,
}) {
  /** The member to run in; every member when absent. */
  @Option(MEMBER_OPTION)
  @Str
  member?: string;

  /** Built with the server's runner and environment; without them when the kernel builds it to read its fields. */
  constructor(private readonly host?: DevToolHost) {
    super();
  }

  /** Runs `stackra lint` and reads its findings. */
  handle(io: CommandIo): Promise<number> {
    const { host, member } = this;
    return runDiagnosticsTool(io, "lint", host, member);
  }
}
