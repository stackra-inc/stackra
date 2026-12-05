/**
 * Stackra file contract:
 * Purpose: `socketHolder(path)`, the process id of the program holding the unix socket at `path` (the engine daemon
 *          on its `encored.sock`), from `lsof -t <path>`, or undefined when no process holds it or it cannot be told.
 *          A `--postgres` dev run names that daemon in its refusal and reads its database settings
 *          (`engineDaemonSettings`), so it can tell its own earlier daemon from another one (STA-3294, risk R2).
 * Boundary: runs `lsof` read-only from its absolute system place (never through `PATH`), without a shell, with a 5 s
 *           limit (`statusOutput`); starts and stops nothing. A missing `lsof` reads as "cannot be told".
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2).
 */
import { statusOutput } from "#node/engine/functions/status-output.function";

/**
 * The process holding the socket.
 *
 * @param path - the absolute socket path.
 * @returns its process id, or undefined.
 * @example
 * socketHolder("/Users/dev/Library/Caches/encore/encored.sock"); // 85780 while the daemon runs
 */
export function socketHolder(path: string): number | undefined {
  // `-t` prints one process id per line; the first is the daemon that bound it.
  const first = /^(\d+)$/m.exec(statusOutput("lsof", ["-t", path]))?.[1];
  return first === undefined ? undefined : Number(first);
}
