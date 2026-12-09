/**
 * Stackra file contract:
 * Purpose: `checkReleaseNotesIndex(index, notes, released)`, the upgrade-note index cross-check (ADR 0013 decision 5,
 *          amendment 2026-12-09, STA-3930): the index page (`upgrading/index.mdx`) links every note in the folder,
 *          every note it links exists, and its notes table has one row for every release line from the first note's
 *          line up to the newest released line, so a release that asks nothing of an app still says so (the 0.36 line
 *          had no row). A line's row is the one whose move ends at it (`0.35.x → 0.36.0`).
 * Boundary: pure; `releaseNoteFindings` reads the files. A repository with no index page has nothing to report.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5, amendment 2026-12-09); STA-2835; STA-3930.
 */
import { RELEASE_NOTES_FOLDER } from "#node/constants/release-notes-folder.constant";

/** The index page of the upgrade notes. */
const INDEX = `${RELEASE_NOTES_FOLDER}/index.mdx`;

/** The release line of a version: `0.36` before 1.0.0, the major after. */
const lineOf = (version: string): string => {
  const [major = "0", minor = "0"] = version.split(".");
  return major === "0" ? `0.${minor}` : major;
};

/** A line as a sortable pair. */
const order = (line: string): [number, number] => {
  const [a = "0", b = "0"] = line.split(".");
  return line.startsWith("0.") ? [0, Number(b)] : [Number(a), 0];
};

/** The line a note file covers: `0-36.mdx` is `0.36`, `2.mdx` is `2`. */
const lineOfNote = (path: string): string | undefined => {
  const m = /\/(?:0-(\d+)|(\d+))\.mdx$/.exec(path);
  if (!m) return undefined;
  return m[1] !== undefined ? `0.${m[1]}` : m[2];
};

/**
 * One finding per unlinked note, dead link and missing line row; empty when the index and the notes agree.
 *
 * @param index - the index page's text, or undefined when it is missing.
 * @param notes - the repository-relative paths of the note pages (the index left out).
 * @param released - every released `@stackra/*` version, from the changelogs.
 * @example
 * checkReleaseNotesIndex("| 0.34.x → 0.35.0 | [Upgrade to 0.35](/customers/upgrading/0-35) | … |",
 *   ["apps/docs/src/docs/customers/upgrading/0-35.mdx"], ["0.35.0", "0.36.0"]);
 * // ["…/index.mdx: no row for the 0.36 release line; …"]
 */
export function checkReleaseNotesIndex(
  index: string | undefined,
  notes: readonly string[],
  released: readonly string[],
): string[] {
  if (index === undefined) return [];
  const findings: string[] = [];
  const pages = notes.filter((path) => path !== INDEX);
  for (const path of pages) {
    const slug = path.slice(RELEASE_NOTES_FOLDER.length + 1, -".mdx".length);
    if (!index.includes(`(/customers/upgrading/${slug})`))
      findings.push(`${INDEX}: does not link ${path}; add its row to the notes table`);
  }
  for (const [, slug] of index.matchAll(/\(\/customers\/upgrading\/([\w.-]+)\)/g))
    if (!pages.includes(`${RELEASE_NOTES_FOLDER}/${slug}.mdx`))
      findings.push(`${INDEX}: links /customers/upgrading/${slug}, which has no page`);
  // The lines the notes table has a row for: the move's target (`→ 0.36.0`, `→ 0.37.0 (pending)`).
  const rows = new Set(
    [...index.matchAll(/^\|[^|\n]*→\s*(\d+\.\d+)(?:\.\w+)?[^|\n]*\|/gm)].map(([, v]) =>
      lineOf(`${v}.0`),
    ),
  );
  const noted = pages.map(lineOfNote).filter((line): line is string => line !== undefined);
  if (noted.length === 0) return findings;
  const first = noted.toSorted(
    (a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1],
  )[0] as string;
  const lines = [...new Set(released.map(lineOf))].filter((line) => {
    const [a, b] = order(line);
    const [x, y] = order(first);
    return a > x || (a === x && b >= y);
  });
  for (const line of lines.toSorted(
    (a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1],
  ))
    if (!rows.has(line))
      findings.push(
        `${INDEX}: no row for the ${line} release line; add one, with its note or "nothing to do" (ADR 0013 decision 5)`,
      );
  return findings;
}
