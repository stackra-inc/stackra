/**
 * Stackra file contract:
 * Purpose: `ClusterImport`, a deployed inventory read back into a cluster file: the declaration, or null, and each
 *          field
 *          it refused to express.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 4.
 */
/** The result of reading a hand-written inventory. */
export interface ClusterImport {
  /** The cluster file's content, ready for `DATA_CLUSTER_SCHEMA`; null when the inventory has no Postgres cluster. */
  readonly cluster: Record<string, unknown> | null;
  /** Each inventory field Runway cannot express, by its path; the take-over waits until it is empty. */
  readonly refused: readonly string[];
}
