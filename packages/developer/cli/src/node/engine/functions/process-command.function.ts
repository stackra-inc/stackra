/**
 * Stackra file contract:
 * Purpose: `processCommand(pid)`, a process's full command line as the system reports it, or undefined when it cannot
 *          be told: `liveDevSession` reads it to confirm a recorded pid is still a `stackra dev`, not a process that
 *          took a dead run's number.
 * Boundary: runs `ps` read-only from its absolute place (`statusOutput`); starts and stops nothing.
 * Runtime: node
 * Governing contract: STA-3299 (re-review N1).
 */
import { statusOutput } from "#node/engine/functions/status-output.function";

/**
 * The command line of process `pid`.
 *
 * @param pid - a process id.
 * @returns its command line, or undefined.
 * @example
 * processCommand(4242); // "node /repo/node_modules/.bin/stackra dev"
 */
export function processCommand(pid: number): string | undefined {
  const command = statusOutput("ps", ["-o", "command=", "-p", String(pid)]).trim();
  return command === "" ? undefined : command;
}
