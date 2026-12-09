/**
 * Stackra file contract:
 * Purpose: `runDiagnosticsTool(io, task, host, member)`, the body of the `typecheck` and `lint` tools: runs
 *          `stackra <task>` in the repository or one member and returns the run with each compiler or linter finding
 *          (file, line, column, code, message, severity) read from its output.
 * Boundary: runs only through the host (`runToolCommand`); writes nothing itself.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: run and explain failures); STA-2873.
 */
import type { CommandIo } from "@stackra/console";

import type { DevToolHost } from "#core/ports/dev-tool-host.port";
import { diagnosticsOf } from "#node/functions/diagnostics-of.function";
import { parseDiagnostics } from "#node/functions/parse-diagnostics.function";
import { runToolCommand } from "#node/functions/run-tool-command.function";

/**
 * Runs `stackra <task>` for a tool and writes its diagnostics.
 *
 * @param io - the command's io; `io.cwd` is the repository root.
 * @param task - `typecheck` or `lint`.
 * @param host - the server's runner and environment, or undefined outside `stackra mcp`.
 * @param member - the member to run in; every member when absent.
 * @example
 * return runDiagnosticsTool(io, "lint", this.host, this.member);
 */
export function runDiagnosticsTool(
  io: CommandIo,
  task: "typecheck" | "lint",
  host: DevToolHost | undefined,
  member: string | undefined,
): Promise<number> {
  return runToolCommand(io, host, [task], {
    member,
    read: (output) => diagnosticsOf(parseDiagnostics(output)),
  });
}
