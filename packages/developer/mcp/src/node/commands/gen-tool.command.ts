/**
 * Stackra file contract:
 * Purpose: `GenToolCommand`, the `gen` tool of the local MCP: runs `stackra gen` for the repository or one member,
 *          `--check` to fail on drift without writing, `--manifests` to write the manifests alone, and returns the run
 *          with each refusal and warning (file, place, code, message, fix) read from its output.
 * Boundary: runs through the CLI runner only, so gen's own gates apply; gen writes only generated files, and
 *           the tool writes its log.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: run gen and explain failures); ADR 0294 (decision 22); STA-2873;
 *                     STA-2886.
 */
import { Command, Option, type CommandIo } from "@stackra/console";
import { Str } from "@stackra/validation";

import { MEMBER_OPTION } from "#node/constants/member-option.constant";
import { RUNNER_TOOL_HINTS } from "#node/constants/runner-tool-hints.constant";
import { parseGenOutput } from "#node/functions/parse-gen-output.function";
import { runToolCommand } from "#node/functions/run-tool-command.function";
import type { DevToolHost } from "#core/ports/dev-tool-host.port";

/** Runs `stackra gen` as a tool. */
export class GenToolCommand extends Command({
  name: "gen",
  description:
    "Run `stackra gen` for the repository or one member (check: fail on drift, write nothing); returns each refusal",
  bin: true,
  tool: RUNNER_TOOL_HINTS,
}) {
  /** Fail on drift instead of writing. */
  @Option({ description: "Fail on a refusal or a stale file instead of writing (the CI gate)" })
  check = false;

  /** Write the manifests alone. */
  @Option({ description: "Write the manifests alone (pass 1)" })
  manifests = false;

  /** The member to run in; every member when absent. */
  @Option(MEMBER_OPTION)
  @Str
  member?: string;

  /** Built with the server's runner and environment; without them when the kernel builds it to read its fields. */
  constructor(private readonly host?: DevToolHost) {
    super();
  }

  /** Runs `stackra gen` and reads its refusals. */
  handle(io: CommandIo): Promise<number> {
    return runToolCommand(
      io,
      this.host,
      ["gen", ...(this.check ? ["--check"] : []), ...(this.manifests ? ["--manifests"] : [])],
      { member: this.member, read: (output) => ({ diagnostics: parseGenOutput(output) }) },
    );
  }
}
