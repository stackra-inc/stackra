/**
 * Stackra file contract:
 * Purpose: `devLogQuery(root, filter)`, the dev log entries a tool asks for, oldest first: read from the repository's
 *          dev log (`readDevLog` of `devLogFile`), narrowed by source, the lowest level kept, member (by key, package name
 *          or folder, compared by its folder from the root), browser report kind, a start time (`parseSince`) and a
 *          text (any case, in the message or the stack); with the log's path from the root.
 * Boundary: reads the dev log and the member folders only. No log yet is a `CommandError` whose fix is `stackra dev`,
 *           so an assistant knows why there is nothing to read; so is an unknown member (`resolveToolMember`) or start
 *           time (`parseSince`).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: the local MCP reads the app); ADR 0296 (decision 1); STA-2889.
 */
import { existsSync } from "node:fs";
import { relative } from "node:path";

import { CommandError } from "@stackra/console";
import type { DevLogEntry } from "@stackra/runway";
import { devLogFile, readDevLog } from "@stackra/runway/node";

import { DEV_LOG_LEVELS } from "#node/constants/dev-log-levels.constant";
import { parseSince } from "#node/functions/parse-since.function";
import { resolveToolMember } from "#node/functions/resolve-tool-member.function";
import type { DevLogFilter } from "#node/types/dev-log-filter.type";

/**
 * The dev log entries `filter` keeps.
 *
 * @param root - the repository root.
 * @param filter - what to keep; everything when empty.
 * @throws CommandError when the repository has no dev log yet.
 * @example
 * devLogQuery("/repo", { level: "warn", member: "commerce", since: "15m" }).entries;
 */
export function devLogQuery(
  root: string,
  filter: DevLogFilter,
): { readonly file: string; readonly entries: DevLogEntry[] } {
  const file = devLogFile(root);
  const shown = relative(root, file) || file;
  if (!existsSync(file))
    throw new CommandError(`No dev log yet at ${shown}`, {
      fix: "run `stackra dev` in the member (or at the root), then try again",
    });
  const lowest = filter.level === undefined ? 0 : DEV_LOG_LEVELS.indexOf(filter.level);
  const needle = filter.search?.toLowerCase();
  const since =
    filter.since === undefined ? undefined : parseSince(filter.since, new Date()).getTime();
  // An entry names its member by folder from the root, "." for the root.
  const member =
    filter.member === undefined ? undefined : resolveToolMember(root, filter.member).dir || ".";
  const entries = readDevLog(file).filter(
    (entry) =>
      (filter.source === undefined || entry.source === filter.source) &&
      DEV_LOG_LEVELS.indexOf(entry.level) >= lowest &&
      (member === undefined || entry.member === member) &&
      (filter.kind === undefined || entry.kind === filter.kind) &&
      (since === undefined || Date.parse(entry.time) >= since) &&
      (needle === undefined ||
        entry.message.toLowerCase().includes(needle) ||
        (entry.stack?.toLowerCase().includes(needle) ?? false)),
  );
  return { file: shown, entries };
}
