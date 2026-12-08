/**
 * Stackra file contract:
 * Purpose: `ClusterState`, the live facts of a cluster from Patroni and SQL: versions, each node's role and lag, the
 *          leader, the dynamic settings and the ones waiting for a restart.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616).
 */
/** One live cluster. */
export interface ClusterState {
  /** The Postgres major version the cluster runs, when known. */
  readonly postgresVersion?: string;
  /** The name of the node that is the current leader, when there is one. */
  readonly leader?: string;
  /** Each node of the cluster with its role, state, replication lag and pending restart. */
  readonly nodes: readonly {
    readonly name: string;
    readonly role: "leader" | "replica" | "standby_leader" | "unknown";
    readonly state: string;
    readonly lagBytes?: number;
    readonly pendingRestart: boolean;
  }[];
  /** Server parameters as Patroni's dynamic configuration holds them. */
  readonly settings: Readonly<Record<string, string>>;
  /** Patroni's failsafe mode. */
  readonly failsafe?: boolean;
}
