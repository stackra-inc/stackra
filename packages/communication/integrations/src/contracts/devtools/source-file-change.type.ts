/**
 * Stackra file contract:
 * Purpose: `SourceFileChange`, one file a commit writes or deletes: its path and its new content, or `null` to delete it.
 * Boundary: a type only. Text content is UTF-8; binary content is bytes. A path is relative to the repository root with
 *           `/` separators, never `..`; the Connection refuses anything else.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */

/** One file in a commit. */
export interface SourceFileChange {
  /** The path from the repository root, with `/` separators. */
  readonly path: string;

  /** The new content, or `null` to delete the file. */
  readonly content: string | Uint8Array | null;

  /** Whether the file is executable; false when absent. */
  readonly executable?: boolean;
}
