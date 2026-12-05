/**
 * Stackra file contract:
 * Purpose: `liveDevSession(cwd, deps?)`, the running `stackra dev` of the member at `cwd`, or undefined: the member's
 *          `.stackra/dev-session.json` names a process that is alive, whose command line is a `stackra dev`, whose
 *          working folder is this member root, and whose record names this member root. A missing, broken or stale
 *          record (a dead process, a reused process id, another member's or another repository's run) is no session
 *          (STA-3299, re-review N1).
 * Boundary: reads one file and asks the system about one process, read-only (`processCommand`, `processCwd`); starts
 *           and stops nothing. Folders are compared resolved, so a link to the member counts as the member.
 * Runtime: node
 * Governing contract: STA-3299 (re-review N1).
 */
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

import { DEV_SESSION_FILE } from "#node/dev-session/constants/dev-session-file.constant";
import type { DevSession } from "#node/dev-session/types/dev-session.type";
import type { LiveDevSessionDeps } from "#node/dev-session/types/live-dev-session-deps.type";
import { processCommand } from "#node/engine/functions/process-command.function";
import { processCwd } from "#node/engine/functions/process-cwd.function";

/** A `stackra dev` command line: the CLI's name, then `dev` as its own word. */
const DEV_COMMAND_LINE = /stackra\S*\s+(?:\S+\s+)*?dev(?:\s|$)/;

/**
 * The raw session record of the member at `cwd`.
 *
 * @param cwd - the member root.
 * @returns the parsed record, or undefined without a readable one.
 */
function readRecord(cwd: string): unknown {
  try {
    return JSON.parse(readFileSync(join(cwd, DEV_SESSION_FILE), "utf8")) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Whether process `pid` is alive; a process of another user still counts (`EPERM`).
 *
 * @param pid - a process id.
 * @returns true while it runs.
 */
function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as { readonly code?: unknown }).code === "EPERM";
  }
}

/**
 * A folder resolved through links, or as written when it does not resolve.
 *
 * @param folder - a folder path.
 * @returns its real path.
 */
function real(folder: string): string {
  try {
    return realpathSync(folder);
  } catch {
    return folder;
  }
}

/**
 * Whether `record` is a well-formed session record.
 *
 * @param record - the parsed file.
 * @returns true for a version 1 record with every field, whose mode, when it has one, is `docker`, or `postgres` with
 *          its server (a record from before the mode existed has none).
 */
function isSession(record: unknown): record is DevSession {
  const value = record as Partial<DevSession> | null;
  return (
    typeof value === "object" &&
    value !== null &&
    value.version === 1 &&
    Number.isInteger(value.pid) &&
    (value.pid ?? 0) > 0 &&
    typeof value.cwd === "string" &&
    typeof value.startedAt === "string" &&
    Number.isInteger(value.gatewayPort) &&
    (value.mode === undefined ||
      value.mode === "docker" ||
      (value.mode === "postgres" && typeof value.postgres === "string"))
  );
}

/**
 * The live `stackra dev` of the member at `cwd`.
 *
 * @param cwd - the member root.
 * @param deps - the machine's inputs; each defaults to the real one.
 * @returns the session, or undefined when none of this member is running.
 * @example
 * liveDevSession("/repo/services/shop")?.gatewayPort; // 4000 while `stackra dev` runs there
 */
export function liveDevSession(cwd: string, deps: LiveDevSessionDeps = {}): DevSession | undefined {
  const record = (deps.read ?? readRecord)(cwd);
  if (!isSession(record)) return undefined;
  const member = real(cwd);
  // A record copied from another member or repository names its own folder.
  if (real(record.cwd) !== member) return undefined;
  if (!(deps.alive ?? isAlive)(record.pid)) return undefined;
  // A dead run's number taken by another program, or a `stackra dev` serving another folder, is not this session.
  const command = (deps.command ?? processCommand)(record.pid);
  if (command === undefined || !DEV_COMMAND_LINE.test(command)) return undefined;
  const folder = (deps.folder ?? processCwd)(record.pid);
  if (folder === undefined || real(folder) !== member) return undefined;
  return record;
}
