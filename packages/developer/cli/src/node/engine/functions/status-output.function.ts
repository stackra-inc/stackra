/**
 * Stackra file contract:
 * Purpose: `statusOutput(cmd, args)`, the output of one read-only status command (`lsof`, `ps`) the engine checks run,
 *          or "" when it does not start or fails, so a missing tool reads as "cannot be told".
 * Boundary: runs the program without a shell, with a 5 s limit; it starts and stops nothing of its own.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5; STA-3299 (review M1).
 */
import { spawnSync } from "node:child_process";

/**
 * A read-only status command's output.
 *
 * @param cmd - the program.
 * @param args - its arguments, never parsed by a shell.
 * @returns its standard output, or "" when it does not start or fails.
 * @example
 * statusOutput("ps", ["-o", "ppid=", "-p", "123"]); // "    1\n"
 */
export function statusOutput(cmd: string, args: string[]): string {
  const result = spawnSync(cmd, args, { encoding: "utf8", timeout: 5000 });
  return result.status === 0 ? result.stdout : "";
}
