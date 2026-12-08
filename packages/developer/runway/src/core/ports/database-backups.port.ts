/**
 * Stackra file contract:
 * Purpose: the `DatabaseBackups` port: a cluster's pgBackRest repository (ADR 0544 decision 12): ensure its stanza,
 *          report its status, run a restore drill, and print the steps of restoring one database to a new name.
 * Boundary: an abstract class that is its own token. `restorePlan` is data only and runs nothing; restoring in place
 *           is break-glass and never a method. Drivers read the repository's credentials by NAME from the job. This
 *           change ships the port and its `memory` driver; the `pigsty` and `pgbackrest` drivers are STA-3618.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 12; Contract; proposed, STA-3616, STA-3618); ADR 0186; ADR 0263.
 */
import { Port } from "@stackra/contracts";

import type { BackupStatus } from "#core/types/backup-status.type";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DrillReport } from "#core/types/drill-report.type";
import type { DrillRequest } from "#core/types/drill-request.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { RestoreRequest } from "#core/types/restore-request.type";

/** A cluster's backups. */
export abstract class DatabaseBackups extends Port {
  /** The driver's name (`pigsty`, `pgbackrest`, `memory`). */
  abstract readonly driver: string;

  /** Creates the stanza when the cluster layer has not (Pigsty creates it at install; then `unchanged`). */
  abstract ensureStanza(cluster: DataCluster): Promise<EnsureOutcome>;

  /** Last full and differential, archive health, restore window, last drill. */
  abstract status(cluster: DataCluster): Promise<BackupStatus>;

  /** Restores to a scratch node, verifies, destroys; answers the report. */
  abstract drill(cluster: DataCluster, request: DrillRequest): Promise<DrillReport>;

  /** The exact steps to restore one database to a new name at a point in time; data only. */
  abstract restorePlan(cluster: DataCluster, request: RestoreRequest): readonly DeployStep[];
}
