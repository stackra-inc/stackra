/**
 * Stackra file contract:
 * Purpose: `readUpgradeNotes(folders, from, to)`, the upgrade notes a move from `from` to `to` crosses, oldest line
 *          first: the page of every release line opened after `from` and at or before `to` (`0-37.mdx` is opened by
 *          `0.37.0`), read from the first folder that holds it, as plain text. A line with no page asks nothing of an
 *          app and is skipped. When no folder reaches the target's line (every folder is a copy shipped with an older
 *          CLI), the target's line is answered with its public page and no text, so the caller can say where to read
 *          it.
 * Boundary: reads the folders; writes nothing. `upgradeNotesFolders` lists them; the index page is never a note.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { UPGRADE_NOTES_PATHS } from "#node/upgrade/constants/upgrade-notes-paths.constant";
import { compareUpgradeVersions } from "#node/upgrade/functions/compare-upgrade-versions.function";
import { plainUpgradeNote } from "#node/upgrade/functions/plain-upgrade-note.function";
import { upgradeNoteLine } from "#node/upgrade/functions/upgrade-note-line.function";
import type { UpgradeNote } from "#node/upgrade/types/upgrade-note.type";
import type { UpgradeNotesFolder } from "#node/upgrade/types/upgrade-notes-folder.type";

/** A note page's file name: `0-37.mdx` or `2.mdx`; captures the line. */
const PAGE = /^((?:0-(?:0|[1-9]\d*))|[1-9]\d*)\.mdx$/;

/** The release that opens a line named like its page: `0-37` is `0.37.0`, `2` is `2.0.0`. */
function lineVersion(line: string): string {
  return line.startsWith("0-") ? `0.${line.slice(2)}.0` : `${line}.0.0`;
}

/** The public page of a line. */
function lineUrl(line: string): string {
  return `${UPGRADE_NOTES_PATHS.origin}${UPGRADE_NOTES_PATHS.page}/${line}`;
}

/**
 * The notes between two versions.
 *
 * @param folders - where to look, first match wins (`upgradeNotesFolders`).
 * @param from - the version the app is on.
 * @param to - the version it moves to.
 * @example
 * readUpgradeNotes(upgradeNotesFolders(root), "0.36.1", "0.37.0").map((note) => note.line); // ["0-37"]
 */
export function readUpgradeNotes(
  folders: readonly UpgradeNotesFolder[],
  from: string,
  to: string,
): readonly UpgradeNote[] {
  const pages = new Map<string, string>();
  for (const { dir } of folders) {
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const line = PAGE.exec(name)?.[1];
      if (line !== undefined && !pages.has(line)) pages.set(line, join(dir, name));
    }
  }
  const notes: UpgradeNote[] = [...pages.entries()]
    .map(([line, path]) => ({ line, path, version: lineVersion(line) }))
    .filter(
      ({ version }) =>
        compareUpgradeVersions(version, from) > 0 && compareUpgradeVersions(version, to) <= 0,
    )
    .toSorted((a, b) => compareUpgradeVersions(a.version, b.version))
    .map(({ line, path, version }) => {
      const page = plainUpgradeNote(readFileSync(path, "utf8"), UPGRADE_NOTES_PATHS.origin);
      return {
        line,
        version,
        title: page.title || `Upgrade to ${version}`,
        description: page.description,
        // The pending note says so in its first paragraph: "From 0.36.x to 0.37.0 (pending)."
        pending: /\(pending\)/.test(page.text.split("\n\n")[0] ?? ""),
        url: lineUrl(line),
        text: page.text,
      };
    });
  // A folder shipped with a CLI knows the lines up to that CLI's own; an authored folder knows them all.
  const target = upgradeNoteLine(to);
  const reach = folders.filter(({ dir }) => existsSync(dir)).map(({ upTo }) => upTo);
  const reached =
    reach.includes(undefined) ||
    reach.some(
      (upTo) =>
        compareUpgradeVersions(upgradeNoteLine(upTo ?? "0.0.0").version, target.version) >= 0,
    );
  if (!reached && compareUpgradeVersions(target.version, from) > 0 && !pages.has(target.line))
    notes.push({
      line: target.line,
      version: target.version,
      title: `Upgrade to ${to}`,
      description: "",
      pending: false,
      url: lineUrl(target.line),
      text: undefined,
    });
  return notes;
}
