/**
 * Stackra file contract:
 * Purpose: `BoardFinding`, one problem the board check found: the file (from the project folder), the line (0 for the
 *          whole file), the rule id, error or warning, and the message that names the Stackra way.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** A board check finding. */
export type BoardFinding = {
  /** The board file the finding is in, relative to the root. */
  readonly file: string;
  /** The 1-based line the finding points at. */
  readonly line: number;
  /** The id of the rule that produced the finding. */
  readonly rule: string;
  /** Whether the finding fails the check (error) or only reports (warning). */
  readonly severity: "error" | "warning";
  /** What is wrong and how to fix it, in one sentence. */
  readonly message: string;
};
