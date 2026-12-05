/**
 * Stackra file contract:
 * Purpose: `writeDevSession(cwd, gatewayPort, pid?, postgres?)`, records the running `stackra dev` in the member's
 *          `.stackra/dev-session.json` (its pid, the member folder, the start time, the gateway port and the database
 *          mode: `docker`, or `postgres` with the server `--postgres` gave, without its user part) and returns the
 *          function that removes the record when the run ends; `stackra db` reads it back through `liveDevSession`
 *          (STA-3299, re-review N1; STA-3294, question 10).
 * Boundary: writes one file in the gitignored `.stackra/` and no secret: the caller passes the `--postgres` server as
 *           `DevPostgres.server`, which carries no user or password. The remover deletes the file only while it
 *           still names this process, so a newer run's record is never removed by an older one; a run killed before it
 *           removes the file leaves a record whose process is gone, which reads as no session.
 * Runtime: node
 * Governing contract: STA-3299 (re-review N1); STA-3294 (question 10: the mode in the record).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { DEV_SESSION_FILE } from "#node/dev-session/constants/dev-session-file.constant";
import type { DevSession } from "#node/dev-session/types/dev-session.type";

/**
 * Records this `stackra dev` for the member at `cwd`.
 *
 * @param cwd - the member root.
 * @param gatewayPort - the gateway port its service runtime serves on.
 * @param pid - the process to record (this one by default).
 * @param postgres - in the `--postgres` mode, the server without its user part (`DevPostgres.server`).
 * @returns the remover, to call when the run ends.
 * @example
 * const remove = writeDevSession("/repo/services/shop", 4000);
 * try { await runTool(); } finally { remove(); }
 */
export function writeDevSession(
  cwd: string,
  gatewayPort: number,
  pid: number = process.pid,
  postgres?: string,
): () => void {
  const file = join(cwd, DEV_SESSION_FILE);
  const session: DevSession = {
    version: 1,
    pid,
    cwd: resolve(cwd),
    startedAt: new Date().toISOString(),
    gatewayPort,
    ...(postgres === undefined ? { mode: "docker" } : { mode: "postgres", postgres }),
  };
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(session, null, 2)}\n`);
  return () => {
    try {
      const current = JSON.parse(readFileSync(file, "utf8")) as { readonly pid?: unknown };
      // Another run took the record over since: it is that run's to remove.
      if (current.pid === pid) rmSync(file, { force: true });
    } catch {
      // Already gone, or unreadable: nothing of this run is left to remove.
    }
  };
}
