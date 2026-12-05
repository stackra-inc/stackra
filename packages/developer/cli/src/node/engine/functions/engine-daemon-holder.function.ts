/**
 * Stackra file contract:
 * Purpose: `engineDaemonHolder(port?)`, the program listening on the engine daemon's fixed local port (9500), as an
 *          absolute path when the system says one, or undefined when nothing listens there or it cannot be told. Doctor
 *          compares it with the delivered engine (questionnaire W: an older engine silently uses a newer daemon, so
 *          the binary holding the port decides which engine builds).
 * Boundary: runs `lsof` and `ps` read-only, without a shell, each with a 5 s limit; starts and stops nothing. Missing
 *           tools read as "cannot be told".
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5 (V6: doctor says which binary holds the daemon ports).
 */
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { isAbsolute } from "node:path";

/** The engine daemon's main local port. */
const DAEMON_PORT = 9500;

/** A read-only status command's output, or "" when it does not start or fails (5 s limit, no shell). */
function run(cmd: string, args: string[]): string {
  const result = spawnSync(cmd, args, { encoding: "utf8", timeout: 5000 });
  return result.status === 0 ? result.stdout : "";
}

/**
 * The program holding the daemon port.
 *
 * @param port - the port (default 9500).
 * @example
 * engineDaemonHolder(); // "/opt/homebrew/bin/encore", or undefined
 */
export function engineDaemonHolder(port = DAEMON_PORT): string | undefined {
  // `-Fp` prints one `p<pid>` line per listening process.
  const pid = /^p(\d+)$/m.exec(run("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fp"]))?.[1];
  if (pid === undefined) return undefined;
  // Linux names the executable in /proc; `ps` there gives only a short name, which cannot be compared.
  try {
    return realpathSync(`/proc/${pid}/exe`);
  } catch {
    // not Linux, or not our process to read
  }
  // macOS `ps -o comm=` prints the executable's full path.
  const command = run("ps", ["-o", "comm=", "-p", pid]).trim();
  return isAbsolute(command) ? command : undefined;
}
