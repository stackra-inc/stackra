/**
 * Stackra file contract:
 * Purpose: `NodeRef`, one node of a cluster by name.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One node. */
export interface NodeRef {
  readonly cluster: string;
  readonly name: string;
}
