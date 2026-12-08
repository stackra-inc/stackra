/**
 * Stackra file contract:
 * Purpose: `timedShellLine(argv, request)`, the shell line the `SandboxHost` drivers whose provider takes a command
 *          string (Daytona, Cloudflare Containers) run for `exec`: the argument vector under `timeout -s KILL` with the
 *          request's limit rounded up to whole seconds, and the request's standard input piped in with `printf`.
 * Boundary: pure. Every word is quoted by `shellQuote`, so nothing in the command or the input is expanded by the
 *           sandbox's shell. The caller builds `argv` (an `env` prefix, when its provider takes no environment), and
 *           still kills its own call after `seconds` plus a margin.
 * Runtime: isomorphic
 * Governing contract: ADR 0543 (decision 2: exec takes an argument vector and a time limit).
 */
import type { SandboxExecRequest } from "#contracts/types/sandbox-exec-request.type";
import { shellQuote } from "#core/functions/shell-quote.function";
import type { TimedShellLine } from "#core/types/timed-shell-line.type";

/**
 * The line that runs `argv` under the request's time limit, with its standard input.
 *
 * @example
 * timedShellLine(["npm", "test"], { command: ["npm", "test"], timeoutMs: 4_500 });
 * // { line: "'timeout' '-s' 'KILL' '5s' 'npm' 'test'", seconds: 5 }
 */
export function timedShellLine(
  argv: readonly string[],
  request: Pick<SandboxExecRequest, "timeoutMs" | "stdin">,
): TimedShellLine {
  const seconds = Math.max(1, Math.ceil(request.timeoutMs / 1000));
  const line = shellQuote(["timeout", "-s", "KILL", `${seconds}s`, ...argv]);
  return {
    line: request.stdin === undefined ? line : `printf %s ${shellQuote([request.stdin])} | ${line}`,
    seconds,
  };
}
