/**
 * Stackra file contract:
 * Purpose: `GeneratedFile`, one file of a generator's plan: its path inside the member, whether the run creates it,
 *          keeps the one already there (a shared file such as a permissions class) or updates it (the member's
 *          `package.json`, when a tenant-owned model needs `@stackra/tenancy`), its new text, and in a dry run its
 *          diff.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (a dry-run mode that returns the file plan and diffs).
 */

/** One planned file. */
export type GeneratedFile = {
  /** The path inside the member, `/`-separated (`src/modules/notes/models/note.model.ts`). */
  readonly path: string;

  /**
   * `create` writes a new file; `keep` uses the one already there and never touches it; `update` replaces an existing
   * file's text (only the member's `package.json`, to declare a package the generated files need).
   */
  readonly status: "create" | "keep" | "update";

  /** The full text of a created or updated file; empty for a kept one. */
  readonly content: string;

  /** The text an updated file had when the plan was made; absent for the other statuses. */
  readonly previous?: string;

  /** In a dry run, the unified diff of a created or updated file; absent otherwise. */
  readonly diff?: string;
};
