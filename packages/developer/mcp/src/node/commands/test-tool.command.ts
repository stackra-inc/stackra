/**
 * Stackra file contract:
 * Purpose: `TestToolCommand`, the `test` tool of the local MCP: runs `stackra test` (gen first, then the member's tests;
 *          every member through Turborepo at the root) in the repository or one member, at a tier, and returns the run
 *          with the Vitest counts, and each failure (file, test path, first error line) as a diagnostic of phase `test`.
 * Boundary: runs through the CLI runner only, so the CLI's command applies; it writes what gen writes and the tool's
 *           log, nothing else. `tests` is null when the run stopped before Vitest printed a summary.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: run and explain failures); ADR 0182 (test tiers); STA-2873;
 *                     STA-2886.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { MEMBER_OPTION } from "#node/constants/member-option.constant";
import { RUNNER_TOOL_HINTS } from "#node/constants/runner-tool-hints.constant";
import { parseTestOutput } from "#node/functions/parse-test-output.function";
import { runToolCommand } from "#node/functions/run-tool-command.function";
import { testDiagnostics } from "#node/functions/test-diagnostics.function";
import type { DevToolHost } from "#core/ports/dev-tool-host.port";

/** Runs the tests. */
export class TestToolCommand extends Command({
  name: "test",
  description:
    "Run `stackra test` (gen, then the tests) for the repository or one member; returns the counts and each failure",
  bin: true,
  tool: RUNNER_TOOL_HINTS,
}) {
  /** The member to run in; every member when absent. */
  @Option(MEMBER_OPTION)
  @Str
  member?: string;

  /** The test tier to run. */
  @Option({
    description: "The test tier; unit when absent (int runs in one member only)",
    choices: ["unit", "int", "e2e"],
  })
  @Str
  tier?: string;

  /** Built with the server's runner and environment; without them when the kernel builds it to read its fields. */
  constructor(private readonly host?: DevToolHost) {
    super();
  }

  /** Runs `stackra test` and reads its summary. */
  handle(io: CommandIo): Promise<number> {
    return runToolCommand(
      io,
      this.host,
      ["test", ...(this.tier === undefined ? [] : [`--tier=${this.tier}`])],
      {
        member: this.member,
        read: (output) => {
          const tests = parseTestOutput(output);
          return { tests: tests ?? null, diagnostics: testDiagnostics(tests) };
        },
      },
    );
  }
}
