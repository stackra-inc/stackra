/**
 * Stackra file contract:
 * Purpose: `SpecApproval`, one "Approved by <who> <YYYY-MM-DD>" a spec carries for a stage.
 * Boundary: type only; `approvalsAt` reads it. Only the approver writes an approval line.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (approval stops); STA-2941.
 */

/** Who approved and on which day. */
export type SpecApproval = {
  /** The approver as written. */
  readonly who: string;

  /** The day, `YYYY-MM-DD`. */
  readonly date: string;
};
