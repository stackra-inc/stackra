/**
 * Stackra file contract:
 * Purpose: `DataDeclaration`, what `planData` plans for: one cluster file, the databases declared on it, the
 *          environment being planned and the vault environment its logins are written to.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 8; proposed, STA-3616); ADR 0525 (amendment of 2026-12-09: the vault layout);
 *                     STA-3858.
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
  /**
   * The vault environment the logins are written to (`prod` for `production`): `vaultLayoutOf`'s, the one
   * `runway vault ensure` made the folders in. The runway environment itself when left out.
   */
  readonly vaultEnvironment?: string;
}
