/**
 * Stackra file contract:
 * Purpose: `WorkerDriverClosureInput`, what `workerDriverClosure` reads: the repository's file list, a reader for one
 *          file, and the workspace members (name and directory) that turn `@stackra/*` and `#...` specifiers into
 *          files.
 * Boundary: type only. The reader returns `undefined` for a file it cannot read, so the walk is pure over the input
 *           and a test passes an in-memory repository.
 * Runtime: node
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3921.
 */

/** The repository the closure walk reads. */
export type WorkerDriverClosureInput = {
  /** Every file git lists, repository-relative with forward slashes. */
  readonly files: readonly string[];

  /** The text of one repository-relative file, or `undefined`. */
  readonly read: (path: string) => string | undefined;

  /** The workspace members: package name (when it has one) and directory ("" for the root). */
  readonly members: readonly { readonly name: string | undefined; readonly dir: string }[];
};
