/**
 * Stackra file contract:
 * Purpose: `KeyScheme`, a repository's issue keys: how a key is found in a branch, a spec folder, a commit trailer or a
 *          task tag, and how it is shown. Keys are full and lower-cased (`sta-163`, `gh-7`).
 * Boundary: type only; `keyScheme` builds it from a `TrackerBlock`.
 * Runtime: isomorphic
 * Governing contract: ADR 0065 (decision 5); ADR 0120 (decision 1); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The key scheme's operations. */
export type KeyScheme = {
  /** The configured prefix (`sta`), or undefined when any `<letters>-<n>` is a key. */
  readonly prefix: string | undefined;

  /** The regular-expression source of one key, matched without regard to case. */
  readonly pattern: string;

  /** The branch shape for messages (`figentra|delegate/sta-<n>-<slug>`). */
  readonly branchShape: string;

  /** The first key in `text`, or a bare number (`12`, `#12`) of the configured prefix; undefined when none. */
  readonly parse: (text: string) => string | undefined;

  /** A key as people write it (`STA-12`). */
  readonly display: (key: string) => string;

  /** Every key in `text`, lower-cased, in order. */
  readonly keys: (text: string) => string[];

  /** The key of a `<key>-<slug>` spec folder name, or undefined. */
  readonly folderKey: (folder: string) => string | undefined;

  /** The folder name of a key and a slug. */
  readonly folder: (key: string, slug: string) => string;

  /** True when `branch` has the tracker's shape. */
  readonly isBranch: (branch: string) => boolean;
};
