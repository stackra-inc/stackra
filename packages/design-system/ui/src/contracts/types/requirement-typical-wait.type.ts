/**
 * Stackra file contract:
 * Purpose: `RequirementTypicalWait`, how long the store usually takes on a requirement, as a range of days (a D-U-N-S
 *          number can take weeks, an Apple organisation enrolment days).
 * Boundary: types only; the figures are data from the requirement catalogue, never a promise the component makes.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12); STA-3735.
 */

/** The usual wait for a requirement, in days. */
export interface RequirementTypicalWait {
  /** The shortest usual wait, in days. */
  readonly minDays: number;
  /** The longest usual wait, in days; equal to `minDays` for a fixed wait. */
  readonly maxDays: number;
}
