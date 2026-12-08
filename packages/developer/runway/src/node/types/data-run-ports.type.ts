/**
 * Stackra file contract:
 * Purpose: `DataRunPorts`, the drivers of one `runway data` run, with the cluster's backups (ADR 0544).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 7, 8; Contract; proposed, STA-3616); ADR 0173.
 */
import type { DatabaseBackups } from "#core/ports/database-backups.port";
import type { DataPorts } from "#core/types/data-ports.type";

/** The ports of one run, with the cluster's backups. */
export interface DataRunPorts extends DataPorts {
  /** The driver for the cluster's backups, needed by drill and restore-plan. */
  readonly backups?: DatabaseBackups;
}
