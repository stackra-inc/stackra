/**
 * Stackra file contract:
 * Purpose: `DataClusterHealth`, a cluster's health: up or down, with each check.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** A cluster's health; a failing check reports `down`, it does not throw. */
export interface DataClusterHealth {
  /** The cluster's overall status: down when any check is down. */
  readonly status: "up" | "down";
  /** Each health check with its own status and an optional detail line. */
  readonly checks: readonly {
    readonly name: string;
    readonly status: "up" | "down";
    readonly detail?: string;
  }[];
}
