/**
 * Stackra file contract:
 * Purpose: `DatabaseConformanceCase`, one case of the shared `Database` suite: its id and the run that answers the
 *          rules the driver missed.
 * Boundary: a type only. A run never asserts with a test framework: it returns its mismatches in words.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { DatabaseConformanceContext } from "#testing/types/database-conformance-context.type";

/** One conformance case. */
export interface DatabaseConformanceCase {
  /** The case id (`database.commit`). */
  readonly id: string;

  /** Runs the case and answers each rule missed; empty when it passed. */
  readonly run: (context: DatabaseConformanceContext) => Promise<string[]>;
}
