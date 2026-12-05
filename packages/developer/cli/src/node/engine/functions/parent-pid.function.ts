/**
 * Stackra file contract:
 * Purpose: `parentPid(pid)`, a process's parent id, or undefined when it cannot be told: `engineAppRunning` reads it to
 *          tell an app the engine daemon started from another program on the gateway port.
 * Boundary: runs `ps` read-only from its absolute place (`statusOutput`: no `PATH`, no shell, 5 s limit); starts and
 *           stops nothing.
 * Runtime: node
 * Governing contract: STA-3299 (review M1).
 */
import { statusOutput } from "#node/engine/functions/status-output.function";

/**
 * The parent of process `pid`.
 *
 * @param pid - a process id.
 * @returns the parent's process id, or undefined when it cannot be told.
 * @example
 * parentPid("4242"); // "49511"
 */
export function parentPid(pid: string): string | undefined {
  const parent = statusOutput("ps", ["-o", "ppid=", "-p", pid]).trim();
  return /^\d+$/.test(parent) ? parent : undefined;
}
