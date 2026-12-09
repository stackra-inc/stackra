/**
 * Stackra file contract:
 * Purpose: unit tests of `checkReleaseNotesIndex`: an unlinked note, a link to no page and a released line with no
 *          row are findings; a complete index (a pending line included) is clean; no index page is nothing to report.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0013 (decision 5, amendment 2026-12-09); STA-3930; ADR 0022 (test placement).
 */
import { describe, expect, it } from "@stackra/testing";

import { checkReleaseNotesIndex } from "#node/functions/check-release-notes-index.function";

const FOLDER = "apps/docs/src/docs/customers/upgrading";
const NOTES = [
  `${FOLDER}/0-34.mdx`,
  `${FOLDER}/0-35.mdx`,
  `${FOLDER}/0-37.mdx`,
  `${FOLDER}/index.mdx`,
];

/** An index page with the notes table rows given. */
const index = (...rows: string[]): string =>
  `# Upgrading\n\n| Move | Note | Work |\n| --- | --- | --- |\n${rows.join("\n")}\n`;

const ROWS = [
  "| 0.33.x → 0.34.0 | [Upgrade to 0.34](/customers/upgrading/0-34) | many |",
  "| 0.34.x → 0.35.0 | [Upgrade to 0.35](/customers/upgrading/0-35) | some |",
  "| 0.35.x → 0.36.x | none | nothing to do |",
  "| 0.36.x → 0.37.0 (pending) | [Upgrade to 0.37](/customers/upgrading/0-37) | some |",
];

describe("checkReleaseNotesIndex", () => {
  it("is clean when every note is linked and every released line has a row", () => {
    expect(
      checkReleaseNotesIndex(index(...ROWS), NOTES, ["0.34.0", "0.35.0", "0.36.0", "0.36.1"]),
    ).toEqual([]);
  });

  it("names a released line without a row", () => {
    expect(
      checkReleaseNotesIndex(
        index(ROWS[0] as string, ROWS[1] as string, ROWS[3] as string),
        NOTES,
        ["0.34.0", "0.35.0", "0.36.1"],
      ),
    ).toEqual([
      `${FOLDER}/index.mdx: no row for the 0.36 release line; add one, with its note or "nothing to do" (ADR 0013 decision 5)`,
    ]);
  });

  it("names a note the index does not link and a link with no page", () => {
    expect(
      checkReleaseNotesIndex(
        index(
          ROWS[0] as string,
          "| 0.34.x → 0.35.0 | [Upgrade to 0.35](/customers/upgrading/0-53) | some |",
        ),
        [`${FOLDER}/0-34.mdx`, `${FOLDER}/0-35.mdx`],
        ["0.34.0", "0.35.0"],
      ),
    ).toEqual([
      `${FOLDER}/index.mdx: does not link ${FOLDER}/0-35.mdx; add its row to the notes table`,
      `${FOLDER}/index.mdx: links /customers/upgrading/0-53, which has no page`,
    ]);
  });

  it("has nothing to report without an index page", () => {
    expect(checkReleaseNotesIndex(undefined, [`${FOLDER}/0-34.mdx`], ["0.40.0"])).toEqual([]);
  });
});
