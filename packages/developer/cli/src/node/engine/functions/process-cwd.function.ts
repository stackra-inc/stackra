/**
 * Stackra file contract:
 * Purpose: `processCwd(pid)`, the working folder of a process, resolved, or undefined when it cannot be told:
 *          `liveDevSession` compares it with the member root, so a `stackra dev` of another folder never counts.
 * Boundary: read-only: Linux names it in `/proc/<pid>/cwd`; elsewhere `lsof -a -p <pid> -d cwd -Fn` from its absolute
 *           place (`statusOutput`) does. Starts and stops nothing.
 * Runtime: node
 * Governing contract: STA-3299 (re-review N1).
 */
import { realpathSync } from "node:fs";

import { statusOutput } from "#node/engine/functions/status-output.function";

/**
 * The working folder of process `pid`.
 *
 * @param pid - a process id.
 * @returns its resolved working folder, or undefined.
 * @example
 * processCwd(4242); // "/repo/services/shop"
 */
export function processCwd(pid: number): string | undefined {
  try {
    return realpathSync(`/proc/${pid}/cwd`);
  } catch {
    // not Linux, or not our process to read
  }
  // `-Fn` prints the descriptor's name on an `n<path>` line.
  const named = /^n(\/.*)$/m.exec(
    statusOutput("lsof", ["-a", "-p", String(pid), "-d", "cwd", "-Fn"]),
  )?.[1];
  if (named === undefined) return undefined;
  try {
    return realpathSync(named);
  } catch {
    return named;
  }
}
