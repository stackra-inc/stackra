/**
 * Stackra file contract:
 * Purpose: `MemoryDatabaseBackupsDriver`, the `memory` driver of the `DatabaseBackups` port (ADR 0544 Contract): a
 *          cluster's stanza, backup times and drills in memory, for unit tests and dry runs. `restorePlan` is the same
 *          pure `dataRestorePlan` every driver answers.
 * Boundary: no network, no command. `drill` passes for every database named in `databases` unless a test lists it in
 *           `failing`, so a test can see both outcomes.
 * Runtime: node
 * Governing contract: ADR 0544 (decision 12; Contract; proposed, STA-3616); ADR 0263.
 */
import { Driver } from "@stackra/container";

import { dataRestorePlan } from "#core/functions/data-restore-plan.function";
import { DatabaseBackups } from "#core/ports/database-backups.port";
import type { BackupStatus } from "#core/types/backup-status.type";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DeployStep } from "#core/types/deploy-step.type";
import type { DrillReport } from "#core/types/drill-report.type";
import type { DrillRequest } from "#core/types/drill-request.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { RestoreRequest } from "#core/types/restore-request.type";

/**
 * Backups in memory.
 *
 * @example
 * const backups = new MemoryDatabaseBackupsDriver({ databases: ["pay_main_production"] });
 * (await backups.drill(euMain, { scratchNode: "data-hel1-1", sampleRows: 100 })).passed; // true
 */
export class MemoryDatabaseBackupsDriver extends Driver(DatabaseBackups) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** Cluster keys whose stanza exists. */
  readonly stanzas = new Set<string>();

  /** The status each cluster reports. */
  readonly statuses = new Map<string, BackupStatus>();

  /** The databases a drill checks. */
  readonly databases: readonly string[];

  /** Databases a drill reports failing. */
  readonly failing: ReadonlySet<string>;

  /** The clock; a test fixes it. */
  readonly now: () => Date;

  /**
   * @param options.databases - the databases a drill checks.
   * @param options.failing - the ones it reports failing.
   * @param options.now - the clock.
   */
  constructor(
    options: {
      readonly databases?: readonly string[];
      readonly failing?: readonly string[];
      readonly now?: () => Date;
    } = {},
  ) {
    super();
    this.databases = options.databases ?? [];
    this.failing = new Set(options.failing ?? []);
    this.now = options.now ?? (() => new Date());
  }

  /** Creates the stanza once. */
  override async ensureStanza(cluster: DataCluster): Promise<EnsureOutcome> {
    if (this.stanzas.has(cluster.key)) return { status: "unchanged", steps: [] };
    this.stanzas.add(cluster.key);
    return { status: "created", steps: [`stanza-create ${cluster.key}`] };
  }

  /** The held status, or an empty one with archiving down. */
  override async status(cluster: DataCluster): Promise<BackupStatus> {
    return this.statuses.get(cluster.key) ?? { archiveOk: false };
  }

  /** A drill over `databases`; records its time as the cluster's last drill. */
  override async drill(cluster: DataCluster, request: DrillRequest): Promise<DrillReport> {
    const startedAt = this.now().toISOString();
    const databases = this.databases.map((database) => ({
      database,
      passed: !this.failing.has(database),
      ...(this.failing.has(database) ? { detail: "row sample differs" } : {}),
    }));
    this.statuses.set(cluster.key, {
      ...(this.statuses.get(cluster.key) ?? { archiveOk: true }),
      lastDrill: startedAt,
    });
    return {
      passed: databases.every((entry) => entry.passed),
      startedAt,
      finishedAt: this.now().toISOString(),
      ...(request.target === undefined ? {} : { restoredTo: request.target }),
      databases,
    };
  }

  /** The restore steps; data only. */
  override restorePlan(cluster: DataCluster, request: RestoreRequest): readonly DeployStep[] {
    return dataRestorePlan(cluster, request);
  }
}
