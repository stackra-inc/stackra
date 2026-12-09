/**
 * Stackra file contract:
 * Purpose: `UPGRADE_NOTES_PATHS`, where the per-release upgrade notes are: the authored pages in the Stackra repository
 *          (one `0-<minor>.mdx` per release line before 1.0.0, `<major>.mdx` after; the folder repo-checks' release
 *          note rule holds), the copy the CLI build ships inside `@stackra/cli`, and the public page of each line on the
 *          docs site.
 * Boundary: data only. `upgradeNotesFolders` reads the folders; `readUpgradeNotes` links each note to `site`.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5: a note for each breaking release); ADR 0199 (decision 2); STA-2835;
 *                     STA-145.
 */

/** The upgrade notes' folders and their public pages. */
export const UPGRADE_NOTES_PATHS = Object.freeze({
  /** The authored pages, relative to the Stackra repository root. */
  repository: "apps/docs/src/docs/customers/upgrading",
  /** The copy the build ships, relative to the `@stackra/cli` package root (inside `files`' `dist`). */
  shipped: "dist/upgrade-notes",
  /** The docs site's origin: a note's links and its own page resolve against it. */
  origin: "https://docs.stackra.figentra.com",
  /** The site path of the notes; a line's page is `<origin><page>/<line>`, such as `/customers/upgrading/0-37`. */
  page: "/customers/upgrading",
});
