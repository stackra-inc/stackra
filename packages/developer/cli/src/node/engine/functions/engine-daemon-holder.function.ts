/**
 * Stackra file contract:
 * Purpose: `engineDaemonHolder(port?)`, the program listening on the engine daemon's fixed local port (9500), as an
 *          absolute path when the system says one, or undefined when nothing listens there or it cannot be told. Doctor
 *          compares it with the delivered engine (questionnaire W: an older engine silently uses a newer daemon, so
 *          the binary holding the port decides which engine builds).
 * Boundary: runs `lsof` and `ps` read-only from their absolute system places (never through `PATH`), without a
 *           shell, each with a 5 s limit; starts and stops nothing. Missing tools read as "cannot be told".
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (V6: doctor says which binary holds the daemon ports).
 */
import { realpathSync } from "node:fs";
import { isAbsolute } from "node:path";

import { ENGINE_DAEMON_PORT } from "#node/engine/constants/engine-daemon-port.constant";
import { listeningPid } from "#node/engine/functions/listening-pid.function";
import { statusOutput } from "#node/engine/functions/status-output.function";

/**
 * The program holding the daemon port.
 *
 * @param port - the port (default 9500).
 * @example
 * engineDaemonHolder(); // "/opt/homebrew/bin/encore", or undefined
 */
export function engineDaemonHolder(port = ENGINE_DAEMON_PORT): string | undefined {
  const pid = listeningPid(port);
  if (pid === undefined) return undefined;
  // Linux names the executable in /proc; `ps` there gives only a short name, which cannot be compared.
  try {
    return realpathSync(`/proc/${pid}/exe`);
  } catch {
    // not Linux, or not our process to read
  }
  // macOS `ps -o comm=` prints the executable's full path.
  const command = statusOutput("ps", ["-o", "comm=", "-p", pid]).trim();
  return isAbsolute(command) ? command : undefined;
}
