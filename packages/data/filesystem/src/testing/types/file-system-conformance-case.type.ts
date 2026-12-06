/**
 * Stackra file contract:
 * Purpose: `FileSystemConformanceCase`, one case of the shared `FileSystem` suite: its id and the run that answers the
 *          rules the disk missed.
 * Boundary: a type only. A run never asserts with a test framework: it returns its mismatches in words.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { FileSystem } from "#contracts/index";

/** One conformance case. */
export interface FileSystemConformanceCase {
  /** The case id (`fs.write-read`). */
  readonly id: string;

  /** Runs the case on a fresh disk and answers each rule missed; empty when it passed. */
  readonly run: (disk: FileSystem) => Promise<string[]>;
}
