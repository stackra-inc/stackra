/**
 * Stackra file contract:
 * Purpose: `listeningPid(port)`, the process id listening on a local TCP port, or undefined when nothing listens there
 *          or it cannot be told. The engine checks read it to tie a port to the engine daemon (`engineDaemonHolder`,
 *          `engineAppRunning`).
 * Boundary: runs `lsof` read-only from its absolute place (`statusOutput`: no `PATH`, no shell, 5 s limit); starts
 *           and stops nothing.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5; STA-3299 (review M1).
 */
import { statusOutput } from "#node/engine/functions/status-output.function";

/**
 * The process listening on `port`.
 *
 * @param port - a local TCP port.
 * @returns its process id, or undefined.
 * @example
 * listeningPid(9500); // "49511", or undefined
 */
export function listeningPid(port: number): string | undefined {
  // `-Fp` prints one `p<pid>` line per listening process; the first is the one to name.
  return /^p(\d+)$/m.exec(
    statusOutput("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fp"]),
  )?.[1];
}
