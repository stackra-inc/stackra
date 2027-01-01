/**
 * Stackra file contract:
 * Purpose: `MemoryDatabaseClusterDriver`, the `memory` driver of the `DatabaseCluster` port (ADR 0544 Contract): a
 *          cluster's dynamic settings, members and pending restarts in memory, for unit tests and dry runs. `render` and
 *          `importInventory` are the same pure functions the `pigsty` driver uses.
 * Boundary: no network. A restart-context change marks every member pending until `scheduleRestart`, which records the
 *           window's next start and clears the flags; a switchover is refused, as in Patroni, when the target lags more
 *           than the cluster's RPO.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 5, 8, 11; Contract; proposed, STA-3616); ADR 0263.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { nextWindowStart } from "#core/functions/next-window-start.function";
import { parsePigstyInventory } from "#core/functions/parse-pigsty-inventory.function";
import { renderDataCluster } from "#core/functions/render-data-cluster.function";
import { DatabaseCluster } from "#core/ports/database-cluster.port";
import type { ClusterImport } from "#core/types/cluster-import.type";
import type { ClusterRender } from "#core/types/cluster-render.type";
import type { ClusterState } from "#core/types/cluster-state.type";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { SelfHostedDataCluster } from "#core/types/self-hosted-data-cluster.type";
import type { DataDatabase } from "#core/types/data-database.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { DataClusterHealth } from "#core/types/data-cluster-health.type";
import type { MaintenanceWindow } from "#core/types/maintenance-window.type";
import type { NodeRef } from "#core/types/node-ref.type";
import type { SettingChange } from "#core/types/setting-change.type";
import type { SettingsOutcome } from "#core/types/settings-outcome.type";
import type { SwitchoverRecord } from "#core/types/switchover-record.type";

/**
 * A cluster layer in memory.
 *
 * @example
 * const cluster = Object.assign(new MemoryDatabaseClusterDriver(), { settings: { max_connections: "400" } });
 * await cluster.applySettings(euMain, [{ name: "work_mem", to: "16MB", context: "reload" }]);
 */
export class MemoryDatabaseClusterDriver extends Driver(DatabaseCluster) {
  /** The driver's name. */
  readonly driver: string = "memory";

  /** Node names waiting for a restart. */
  readonly pending = new Set<string>();

  /** Every write, in order (`settings work_mem`, `restart data-fsn1-1 at …`, `switchover a -> b`). */
  readonly calls: string[] = [];

  /** Dynamic settings by parameter name; a test sets the ones the cluster starts with. */
  settings: Record<string, string> = {};

  /** Replication lag by node name, in bytes; a test sets it. */
  lag: Record<string, number> = {};

  /** Optional direct endpoint host reported for a managed Neon cluster in tests. */
  endpointHost?: string;

  /** The clock; a test fixes it. */
  now: () => Date = () => new Date();

  /** The leader's node name; the first primary of the cluster file when not set. */
  leader: string | undefined;

  /** The inventory and OpenTofu inputs; pure. */
  override render(cluster: DataCluster, databases: readonly DataDatabase[]): ClusterRender {
    return renderDataCluster(cluster, databases);
  }

  /** A deployed inventory read back. */
  override importInventory(inventory: string): ClusterImport {
    return parsePigstyInventory(inventory);
  }

  /** The held facts. */
  override async inspect(cluster: DataCluster): Promise<ClusterState> {
    if (cluster.driver === "neon")
      return {
        postgresVersion: String(cluster.pgVersion),
        leader: `ep-${cluster.key}`,
        ...(this.endpointHost === undefined
          ? {}
          : {
              endpointHost: this.endpointHost,
              pooledEndpointHost: this.endpointHost.replace(/^([^.]+)\./, "$1-pooler."),
            }),
        nodes: [{ name: `ep-${cluster.key}`, role: "leader", state: "active", pendingRestart: false }],
        settings: {},
      };
    const leader = this.leaderOf(cluster);
    return {
      ...(leader === undefined ? {} : { leader }),
      nodes: cluster.nodes.map((node) => ({
        name: node.name,
        role: node.name === leader ? ("leader" as const) : ("replica" as const),
        state: node.name === leader ? "running" : "streaming",
        ...(node.name === leader ? {} : { lagBytes: this.lag[node.name] ?? 0 }),
        pendingRestart: this.pending.has(node.name),
      })),
      settings: { ...this.settings },
      failsafe: cluster.failover.failsafe,
    };
  }

  /** Sets each value; a restart-context change marks every node pending. */
  override async applySettings(
    cluster: DataCluster,
    changes: readonly SettingChange[],
  ): Promise<SettingsOutcome> {
    if (cluster.driver === "neon") return { applied: [], pendingRestart: [] };
    const applied: string[] = [];
    const pendingRestart: string[] = [];
    for (const change of changes) {
      this.settings[change.name] = change.to;
      this.calls.push(`settings ${change.name}`);
      if (change.context === "restart") {
        pendingRestart.push(change.name);
        for (const node of cluster.nodes) this.pending.add(node.name);
      } else applied.push(change.name);
    }
    return { applied, pendingRestart };
  }

  /** Records a restart of each pending node at the window's next start and clears the flags. */
  override async scheduleRestart(
    _cluster: DataCluster,
    window: MaintenanceWindow,
  ): Promise<EnsureOutcome> {
    if (this.pending.size === 0) return { status: "unchanged", steps: [] };
    const at = nextWindowStart(window, this.now()).toISOString();
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const steps = [...this.pending].sort().map((name) => `restart ${name} at ${at}`);
    this.calls.push(...steps);
    this.pending.clear();
    return { status: "altered", steps };
  }

  /** Moves the leader to `target`; refused when it lags more than the RPO. */
  override async switchover(cluster: DataCluster, target: NodeRef): Promise<SwitchoverRecord> {
    if (cluster.driver === "neon")
      throw new RunwayUnresolvedError(`cluster ${cluster.key}: Neon manages failover automatically`);
    const from = this.leaderOf(cluster);
    if (from === undefined)
      throw new RunwayUnresolvedError(`cluster ${cluster.key}: no leader to switch over from`);
    if (!cluster.nodes.some((node) => node.name === target.name))
      throw new RunwayUnresolvedError(`cluster ${cluster.key}: ${target.name} is not a member`);
    const lag = this.lag[target.name] ?? 0;
    if (lag > cluster.failover.rpoBytes)
      throw new RunwayUnresolvedError(
        `cluster ${cluster.key}: ${target.name} lags ${lag} bytes, more than the RPO of ${cluster.failover.rpoBytes}`,
      );
    this.leader = target.name;
    this.calls.push(`switchover ${from} -> ${target.name}`);
    return { cluster: cluster.key, from, to: target.name, at: this.now().toISOString() };
  }

  /** Up when there is a leader and every replica is within the lag threshold. */
  override async health(cluster: DataCluster): Promise<DataClusterHealth> {
    if (cluster.driver === "neon")
      return {
        status: "up",
        checks: [{ name: "neon-endpoint", status: "up", detail: this.endpointHost ?? cluster.project }],
      };
    const leader = this.leaderOf(cluster);
    const checks: DataClusterHealth["checks"][number][] = [
      leader === undefined
        ? { name: "leader", status: "down", detail: "no leader" }
        : { name: "leader", status: "up", detail: leader },
    ];
    for (const node of cluster.nodes)
      if (node.name !== leader) {
        const lag = this.lag[node.name] ?? 0;
        checks.push({
          name: `lag ${node.name}`,
          status: lag <= cluster.monitoring.lagBytes ? "up" : "down",
          detail: `${lag} bytes`,
        });
      }
    return { status: checks.every((check) => check.status === "up") ? "up" : "down", checks };
  }

  /** The leader in effect. */
  private leaderOf(cluster: SelfHostedDataCluster): string | undefined {
    return this.leader ?? cluster.nodes.find((node) => node.role === "primary")?.name;
  }
}
