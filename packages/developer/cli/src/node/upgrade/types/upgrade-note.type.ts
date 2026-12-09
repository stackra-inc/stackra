/**
 * Stackra file contract:
 * Purpose: `UpgradeNote`, the upgrade note of one release line between two versions: the line (`0-37`), the release
 *          that opens it (`0.37.0`), its title and summary, whether it is still pending, its public page and its text
 *          as plain terminal lines. `text` is undefined when no notes folder this CLI can read reaches that line (the
 *          CLI is older than the target): the page is then the only source.
 * Boundary: type only; `readUpgradeNotes` builds it.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 5); ADR 0199 (decision 2); STA-145.
 */

/** One release line's upgrade note. */
export type UpgradeNote = {
  /** The line, as its page is named: `0-37` before 1.0.0, `2` after. */
  readonly line: string;

  /** The release that opens the line: `0.37.0`, `2.0.0`. */
  readonly version: string;

  /** The page title, such as `Upgrade to 0.37`. */
  readonly title: string;

  /** The page's one-paragraph summary; empty when unknown. */
  readonly description: string;

  /** True while the release is not published yet (the note is written ahead of it). */
  readonly pending: boolean;

  /** The public page, such as `https://docs.stackra.figentra.com/customers/upgrading/0-37`. */
  readonly url: string;

  /** The note as plain text; undefined when this CLI holds no copy of it. */
  readonly text: string | undefined;
};
