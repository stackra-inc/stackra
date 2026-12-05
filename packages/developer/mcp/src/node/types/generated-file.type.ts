/**
 * Stackra file contract:
 * Purpose: `GeneratedFile`, one file of a generator's plan: its path inside the member, whether the run creates it or
 *          keeps the one already there (a shared file such as a permissions class), its text when it is created, and
 *          in a dry run its diff.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (a dry-run mode that returns the file plan and diffs).
 */

/** One planned file. */
export type GeneratedFile = {
  /** The path inside the member, `/`-separated (`src/modules/notes/models/note.model.ts`). */
  readonly path: string;

  /** `create` writes a new file; `keep` uses the one already there and never touches it. */
  readonly status: "create" | "keep";

  /** The full text of a created file; empty for a kept one. */
  readonly content: string;

  /** In a dry run, the unified diff of a created file against nothing; absent otherwise. */
  readonly diff?: string;
};
