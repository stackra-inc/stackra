/**
 * Stackra file contract:
 * Purpose: `engineDaemonSettings(pid)`, the external Postgres settings (`ENGINE_POSTGRES_SETTINGS`) a running engine
 *          daemon was started with, read from its environment: `/proc/<pid>/environ` on Linux, `ps -E` on macOS. A
 *          daemon started with none answers `{}`. A `--postgres` dev run compares them with its own: the same four
 *          values mean the engine client will not restart that daemon (it is this mode's own earlier daemon); any other
 *          answer means it would (STA-3294, risk R2).
 * Boundary: read-only; runs `ps` from its absolute system place without a shell (`statusOutput`) or reads one `/proc`
 *           file. Only the four setting names are kept; every other variable of the daemon's environment is dropped
 *           unread, and the values are compared, never printed. Undefined when the environment cannot be read (another
 *           user's process, no `ps`), which reads as "not this mode's daemon".
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2); the secrets rule (a secret is compared or named, never printed).
 */
import { readFileSync } from "node:fs";

import { ENGINE_POSTGRES_SETTINGS } from "#node/dev-postgres/constants/engine-postgres-settings.constant";
import { statusOutput } from "#node/engine/functions/status-output.function";

/** The settings' names, for the lookups below. */
const NAMES: ReadonlySet<string> = new Set(ENGINE_POSTGRES_SETTINGS);

/**
 * The environment lines of `pid`, or undefined when they cannot be read.
 *
 * @param pid - the daemon's process id.
 * @returns `NAME=value` items; on macOS one per word, since `ps -E` prints them space-separated after the command.
 */
function environmentItems(pid: number): string[] | undefined {
  try {
    // Linux: the exact environment, one NUL-separated item each.
    return readFileSync(`/proc/${pid}/environ`, "utf8").split("\0");
  } catch {
    // not Linux, or not ours to read
  }
  const output = statusOutput("ps", ["-E", "-o", "command=", "-p", String(pid)]);
  return output === "" ? undefined : output.trim().split(/\s+/);
}

/**
 * The external Postgres settings of the daemon `pid`.
 *
 * @param pid - the daemon's process id.
 * @returns the settings it holds, by name (`{}` for none), or undefined when its environment cannot be read.
 * @example
 * engineDaemonSettings(85780); // {} for a daemon on the engine's Docker driver
 */
export function engineDaemonSettings(pid: number): Readonly<Record<string, string>> | undefined {
  const items = environmentItems(pid);
  if (items === undefined) return undefined;
  const settings: Record<string, string> = {};
  for (const item of items) {
    const equals = item.indexOf("=");
    if (equals <= 0) continue;
    const name = item.slice(0, equals);
    if (NAMES.has(name)) settings[name] = item.slice(equals + 1);
  }
  return settings;
}
