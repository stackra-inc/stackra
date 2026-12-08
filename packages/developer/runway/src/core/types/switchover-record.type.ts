/**
 * Stackra file contract:
 * Purpose: `SwitchoverRecord`, a planned switchover: from which node to which, and when.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One switchover. */
export interface SwitchoverRecord {
  readonly cluster: string;
  readonly from: string;
  readonly to: string;
  /** ISO time it was requested. */
  readonly at: string;
}
