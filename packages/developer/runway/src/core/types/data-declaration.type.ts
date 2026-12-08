/**
 * Stackra file contract:
 * Purpose: `DataDeclaration`, what `planData` plans for: one cluster file, the databases declared on it, and the
 *          environment being planned.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8; proposed, STA-3616).
 */
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";

/** The declared side of a plan. */
export interface DataDeclaration {
  /** The cluster file's declaration, which holds the servers, settings and backups. */
  readonly cluster: DataCluster;
  /** Every database whose `cluster` names this cluster for `environment`; others are skipped. */
  readonly databases: readonly DataDatabase[];
  /** The environment whose databases this declaration covers. */
  readonly environment: string;
}
