/**
 * Stackra file contract:
 * Purpose: `NodeRef`, one node of a cluster by name.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** A reference to one node of a cluster. */
export interface NodeRef {
  /** The key of the cluster the node belongs to. */
  readonly cluster: string;
  /** The node's name in the cluster. */
  readonly name: string;
}
