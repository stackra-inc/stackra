/**
 * Stackra file contract:
 * Purpose: `SwitchoverRecord`, a planned switchover: from which node to which, and when.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** The record of one planned switchover from one node to another. */
export interface SwitchoverRecord {
  /** The key of the cluster that switched over. */
  readonly cluster: string;
  /** The leader node before the switchover. */
  readonly from: string;
  /** The node that became the leader. */
  readonly to: string;
  /** ISO time it was requested. */
  readonly at: string;
}
