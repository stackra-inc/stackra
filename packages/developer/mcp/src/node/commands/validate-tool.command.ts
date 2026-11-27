/**
 * Stackra file contract:
 * Purpose: `ValidateToolCommand`, the `validate` tool of the local MCP: runs `stackra validate` (the config, structure,
 *          docs, catalogue and spec checks) and returns the run with its output.
 * Boundary: runs through the CLI runner only; reads the checkout and writes nothing but the tool's log.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: run validate and explain failures); ADR 0129; STA-2873; STA-2886.
 */
import { Command, type CommandIo } from "@stackra/console";

import { runToolCommand } from "#node/functions/run-tool-command.function";
import type { DevToolHost } from "#core/ports/dev-tool-host.port";

/** Runs `stackra validate` as a tool. */
export class ValidateToolCommand extends Command({
  name: "validate",
  description:
    "Run `stackra validate` (config, structure, docs, catalogues, spec) and return its findings",
  bin: true,
  tool: { readOnly: true },
}) {
  /** Built with the server's runner and environment; without them when the kernel builds it to read its fields. */
  constructor(private readonly host?: DevToolHost) {
    super();
  }

  /** Runs `stackra validate`. */
  handle(io: CommandIo): Promise<number> {
    return runToolCommand(io, this.host, ["validate"]);
  }
}
