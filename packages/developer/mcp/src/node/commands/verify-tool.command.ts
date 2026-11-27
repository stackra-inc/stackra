/**
 * Stackra file contract:
 * Purpose: `VerifyToolCommand`, the `verify` tool of the local MCP: runs `stackra verify --format=json` (every check
 *          phase, tests included), optionally over the changed files only or past a failed phase, and returns the run
 *          with its findings and their counts by phase and severity.
 * Boundary: runs through the CLI runner only and never fixes. `report` is false when the run printed no report.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: run verify and explain failures); STA-2873; STA-2886.
 */
import { Command, Option, type CommandIo } from "@stackra/console";

import { RUNNER_TOOL_HINTS } from "#node/constants/runner-tool-hints.constant";
import { checkReport } from "#node/functions/check-report.function";
import { runToolCommand } from "#node/functions/run-tool-command.function";
import type { DevToolHost } from "#core/ports/dev-tool-host.port";

/** Runs the full gate. */
export class VerifyToolCommand extends Command({
  name: "verify",
  description: "Run `stackra verify` (every check phase, tests included); returns each finding",
  bin: true,
  tool: RUNNER_TOOL_HINTS,
}) {
  /** Changed files only. */
  @Option({ description: "Only the files changed from origin/main" })
  affected = false;

  /** Past a failure. */
  @Option({ description: "Run every phase even after one fails" })
  keepGoing = false;

  /** Built with the server's runner and environment; without them when the kernel builds it to read its fields. */
  constructor(private readonly host?: DevToolHost) {
    super();
  }

  /** Runs `stackra verify --format=json` and reads its report. */
  handle(io: CommandIo): Promise<number> {
    return runToolCommand(
      io,
      this.host,
      [
        "verify",
        "--format=json",
        ...(this.affected ? ["--affected"] : []),
        ...(this.keepGoing ? ["--keep-going"] : []),
      ],
      { read: checkReport },
    );
  }
}
