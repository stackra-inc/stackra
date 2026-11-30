/**
 * Stackra file contract:
 * Purpose: `Checked`, a check's outcome split by severity: problems fail the gate, warnings are reported only.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (big specs fail, smaller ones warn); STA-1945 (FR-29, FR-30); STA-2941.
 */

/** Problems and warnings. */
export type Checked = {
  /** What fails the gate. */
  readonly problems: string[];

  /** What is reported and passes. */
  readonly warnings: string[];
};
