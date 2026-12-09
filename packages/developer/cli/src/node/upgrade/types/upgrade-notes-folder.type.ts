/**
 * Stackra file contract:
 * Purpose: `UpgradeNotesFolder`, one folder of upgrade note pages `readUpgradeNotes` reads, and how far it reaches: a
 *          copy shipped inside a `@stackra/cli` package holds every line up to that package's version; the authored
 *          folder of a Stackra checkout holds every line, the pending one included.
 * Boundary: type only; `upgradeNotesFolders` lists them.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */

/** A folder of `0-<minor>.mdx` and `<major>.mdx` pages. */
export type UpgradeNotesFolder = {
  /** The absolute folder. */
  readonly dir: string;

  /** The version of the CLI that shipped it, the last release it can know; undefined for an authored folder. */
  readonly upTo: string | undefined;
};
