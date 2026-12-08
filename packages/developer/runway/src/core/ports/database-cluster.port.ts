/**
 * Stackra file contract:
 * Purpose: the `DatabaseCluster` port: one Figentra Data cluster, the "master" (ADR 0544 decision 4). It renders the
 *          cluster's files (the Pigsty inventory and the OpenTofu inputs), reads a deployed inventory back, reads the
 *          live facts, applies server settings through Patroni's dynamic configuration, schedules a restart inside
 *          the maintenance window, runs a planned switchover, and reports health.
 * Boundary: an abstract class that is its own token. `render` and `importInventory` are pure and carry no secret; the
 *           other methods reach a live cluster with credentials the driver reads by NAME from the job (the cluster
 *           file's `admin.secrets`). Settings never go through `ALTER SYSTEM`, which Patroni overrides. `health`
 *           reports `down`, it never throws. Drivers: `pigsty` and `memory` in `@stackra/runway/node`.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 2, 4, 8, 11; Contract; proposed, STA-3616); ADR 0263 (ports resolve by type).
 */
import { Port } from "@stackra/contracts";

import type { ClusterImport } from "#core/types/cluster-import.type";
import type { ClusterRender } from "#core/types/cluster-render.type";
import type { ClusterState } from "#core/types/cluster-state.type";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { DataClusterHealth } from "#core/types/data-cluster-health.type";
import type { MaintenanceWindow } from "#core/types/maintenance-window.type";
import type { NodeRef } from "#core/types/node-ref.type";
import type { SettingChange } from "#core/types/setting-change.type";
import type { SettingsOutcome } from "#core/types/settings-outcome.type";
import type { SwitchoverRecord } from "#core/types/switchover-record.type";

/** The cluster layer. */
export abstract class DatabaseCluster extends Port {
  /** The driver's name (`pigsty`, `memory`). */
  abstract readonly driver: string;

  /** The cluster's files for itself and its databases; pure, no secret. */
  abstract render(cluster: DataCluster, databases: readonly DataDatabase[]): ClusterRender;

  /** A deployed inventory read back into a cluster declaration; refuses what it cannot express. */
  abstract importInventory(inventory: string): ClusterImport;

  /** Live facts: versions, node roles, leader, lag, dynamic settings. */
  abstract inspect(cluster: DataCluster): Promise<ClusterState>;

  /** Patroni dynamic configuration (never `ALTER SYSTEM`); answers the settings that wait for a restart. */
  abstract applySettings(
    cluster: DataCluster,
    changes: readonly SettingChange[],
  ): Promise<SettingsOutcome>;

  /** A Patroni scheduled restart of the nodes with pending restarts, at the next start of `window`. */
  abstract scheduleRestart(cluster: DataCluster, window: MaintenanceWindow): Promise<EnsureOutcome>;

  /** A planned switchover to `target`; refused when it lags more than the cluster's RPO. */
  abstract switchover(cluster: DataCluster, target: NodeRef): Promise<SwitchoverRecord>;

  /** Health; a failing check reports `down`, it does not throw. */
  abstract health(cluster: DataCluster): Promise<DataClusterHealth>;
}
