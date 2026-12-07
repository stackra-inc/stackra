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
  readonly file: string;
  readonly line: number;
  readonly rule: string;
  readonly severity: "error" | "warning";
  readonly message: string;
};
