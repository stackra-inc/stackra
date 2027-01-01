/**
 * Stackra file contract:
 * Purpose: `PigstyDatabaseClusterDriver`, the `pigsty` driver of the `DatabaseCluster` port (ADR 0544 decisions 1, 2,
 *          4, 5, 8, 11): renders the cluster's Pigsty inventory and OpenTofu inputs (`renderDataCluster`), reads a
 *          deployed inventory back (`parsePigstyInventory`), and talks to Patroni's REST API on the data nodes for the
 *          live facts (`GET /cluster`, `GET /config`), server settings (`PATCH /config`, Patroni's dynamic
 *          configuration, never `ALTER SYSTEM`), scheduled restarts in the maintenance window (`POST /restart` with
 *          `schedule` and `restart_pending`), planned switchovers (`POST /switchover`) and health.
 * Boundary: runs where the data nodes' private addresses are reachable (the admin node, or a job through the admin
 *           tunnel). Patroni's write endpoints need its REST password, read by NAME from the job's environment
 *           (`admin.secrets.patroniPassword`); it is sent only in the Authorization header and never logged or returned.
 *           Each node is tried in turn, so one node down does not fail a read. A switchover is refused when the target
 *           lags more than the cluster's `failover.rpoBytes`. `health` never throws: a failing check reports `down`.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 1, 2, 4, 5, 8, 11; Contract; proposed, STA-3616); ADR 0263; ADR 0173.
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
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Patroni's user for its REST API's write endpoints (Pigsty's `patroni_username` default). */
const PATRONI_USER = "postgres";

/** One member as `GET /cluster` answers it. */
interface PatroniMember {
  readonly name?: unknown;
  readonly role?: unknown;
  readonly state?: unknown;
  readonly lag?: unknown;
  readonly pending_restart?: unknown;
}

/** A member's role in the port's words. */
function roleOf(value: unknown): ClusterState["nodes"][number]["role"] {
  if (value === "leader" || value === "master" || value === "primary") return "leader";
  if (value === "replica" || value === "sync_standby" || value === "standby") return "replica";
  if (value === "standby_leader") return "standby_leader";
  return "unknown";
}

/**
 * Pigsty's cluster layer, through Patroni.
 *
 * @example
 * const cluster = new PigstyDatabaseClusterDriver();
 * const state = await cluster.inspect(euMain); // { leader: "data-fsn1-1", nodes: [...], settings: {...} }
 */
/** Narrows to a self-hosted cluster; Neon is served by NeonDatabaseClusterDriver. */
function selfHostedOf(cluster: DataCluster): SelfHostedDataCluster {
  if (cluster.driver === "neon")
    throw new RunwayUnresolvedError(`cluster ${cluster.key}: Pigsty cluster driver does not handle neon`);
  return cluster;
}

export class PigstyDatabaseClusterDriver extends Driver(DatabaseCluster) {
  /** The driver's name. */
  readonly driver: string = "pigsty";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  fetch: typeof fetch = globalThis.fetch;

  /** The clock; a test replaces it. */
  now: () => Date = () => new Date();

  /** The inventory and OpenTofu inputs; pure. */
  override render(cluster: DataCluster, databases: readonly DataDatabase[]): ClusterRender {
    return renderDataCluster(cluster, databases);
  }

  /** A deployed inventory read back; refuses what it cannot express. */
  override importInventory(inventory: string): ClusterImport {
    return parsePigstyInventory(inventory);
  }

  /** Live facts from `/cluster` and `/config`. */
  override async inspect(cluster: DataCluster): Promise<ClusterState> {
    const members = await this.members(cluster);
    const config = await this.read(cluster, "/config");
    const postgresql = (config["postgresql"] ?? {}) as { parameters?: Record<string, unknown> };
    const settings: Record<string, string> = {};
    for (const [name, value] of Object.entries(postgresql.parameters ?? {}))
      settings[name] = String(value);
    const nodes = members.map((member) => ({
      name: String(member.name ?? ""),
      role: roleOf(member.role),
      state: String(member.state ?? "unknown"),
      ...(typeof member.lag === "number" ? { lagBytes: member.lag } : {}),
      pendingRestart: member.pending_restart === true,
    }));
    const leader = nodes.find((node) => node.role === "leader")?.name;
    return {
      ...(leader === undefined ? {} : { leader }),
      nodes,
      settings,
      ...(typeof config["failsafe_mode"] === "boolean"
        ? { failsafe: config["failsafe_mode"] }
        : {}),
    };
  }

  /** Patches Patroni's dynamic configuration, then reads which settings now wait for a restart. */
  override async applySettings(
    cluster: DataCluster,
    changes: readonly SettingChange[],
  ): Promise<SettingsOutcome> {
    if (changes.length === 0) return { applied: [], pendingRestart: [] };
    const parameters: Record<string, string> = {};
    for (const change of changes) parameters[change.name] = change.to;
    await requestJson(this.fetch, {
      what: "Patroni PATCH /config",
      method: "PATCH",
      url: `${this.primaryBase(cluster)}/config`,
      headers: this.writeHeaders(cluster),
      body: { postgresql: { parameters } },
    });
    const pending = (await this.members(cluster)).some((member) => member.pending_restart === true);
    const restart = changes
      .filter((change) => change.context === "restart")
      .map((change) => change.name);
    return {
      applied: changes.filter((change) => change.context === "reload").map((change) => change.name),
      pendingRestart: pending ? restart : [],
    };
  }

  /** A scheduled restart of each node with a pending restart, at the next start of `window`. */
  override async scheduleRestart(
    rawCluster: DataCluster,
    window: MaintenanceWindow,
  ): Promise<EnsureOutcome> {
    const cluster = selfHostedOf(rawCluster);
    const pending = (await this.members(cluster)).filter(
      (member) => member.pending_restart === true,
    );
    if (pending.length === 0) return { status: "unchanged", steps: [] };
    const schedule = nextWindowStart(window, this.now()).toISOString();
    const steps: string[] = [];
    for (const member of pending) {
      const name = String(member.name ?? "");
      const node = cluster.nodes.find((entry) => entry.name === name);
      if (node === undefined) continue;
      await requestJson(this.fetch, {
        what: `Patroni POST /restart on ${name}`,
        method: "POST",
        url: `http://${node.privateIp}:${cluster.patroniPort}/restart`,
        headers: this.writeHeaders(cluster),
        body: { schedule, restart_pending: true },
        // 409: a restart is already scheduled on this node; idempotent.
        accept: [409],
      });
      steps.push(`restart ${name} at ${schedule}`);
    }
    return { status: steps.length > 0 ? "altered" : "unchanged", steps };
  }

  /** A planned switchover to `target`; refused when it lags more than the cluster's RPO. */
  override async switchover(rawCluster: DataCluster, target: NodeRef): Promise<SwitchoverRecord> {
    const cluster = selfHostedOf(rawCluster);
    const members = await this.members(cluster);
    const leader = members.find((member) => roleOf(member.role) === "leader");
    const candidate = members.find((member) => member.name === target.name);
    if (leader === undefined)
      throw new RunwayUnresolvedError(`cluster ${cluster.key}: no leader to switch over from`);
    if (candidate === undefined)
      throw new RunwayUnresolvedError(`cluster ${cluster.key}: ${target.name} is not a member`);
    if (candidate.name === leader.name)
      throw new RunwayUnresolvedError(
        `cluster ${cluster.key}: ${target.name} is already the leader`,
      );
    const lag = typeof candidate.lag === "number" ? candidate.lag : Number.POSITIVE_INFINITY;
    if (lag > cluster.failover.rpoBytes)
      throw new RunwayUnresolvedError(
        `cluster ${cluster.key}: ${target.name} lags ${Number.isFinite(lag) ? `${lag} bytes` : "an unknown amount"}, more than the RPO of ${cluster.failover.rpoBytes}`,
      );
    await requestJson(this.fetch, {
      what: "Patroni POST /switchover",
      method: "POST",
      url: `${this.primaryBase(cluster)}/switchover`,
      headers: this.writeHeaders(cluster),
      body: { leader: String(leader.name), candidate: target.name },
    });
    return {
      cluster: cluster.key,
      from: String(leader.name),
      to: target.name,
      at: this.now().toISOString(),
    };
  }

  /** Leader present, every declared node a running member, lag within the alert threshold, failsafe as declared. */
  override async health(rawCluster: DataCluster): Promise<DataClusterHealth> {
    const cluster = selfHostedOf(rawCluster);
    const checks: DataClusterHealth["checks"][number][] = [];
    try {
      const state = await this.inspect(cluster);
      checks.push(
        state.leader === undefined
          ? { name: "leader", status: "down", detail: "no leader" }
          : { name: "leader", status: "up", detail: state.leader },
      );
      for (const node of cluster.nodes) {
        const found = state.nodes.find((entry) => entry.name === node.name);
        const running = found !== undefined && /running|streaming/.test(found.state);
        checks.push({
          name: `node ${node.name}`,
          status: running ? "up" : "down",
          detail: found?.state ?? "not a member",
        });
        if (found !== undefined && found.role === "replica") {
          const lag = found.lagBytes ?? Number.POSITIVE_INFINITY;
          checks.push({
            name: `lag ${node.name}`,
            status: lag <= cluster.monitoring.lagBytes ? "up" : "down",
            detail: `${lag} bytes`,
          });
        }
      }
      if (state.failsafe !== undefined)
        checks.push({
          name: "failsafe",
          status: state.failsafe === cluster.failover.failsafe ? "up" : "down",
          detail: String(state.failsafe),
        });
    } catch (error) {
      checks.push({
        name: "patroni",
        status: "down",
        detail: error instanceof Error ? error.message : String(error),
      });
    }
    return { status: checks.every((check) => check.status === "up") ? "up" : "down", checks };
  }

  /** Patroni's base URL on each data node, primary first. */
  private bases(rawCluster: DataCluster): string[] {
    const cluster = selfHostedOf(rawCluster);
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
    const nodes = [...cluster.nodes].sort((left, right) =>
      left.role === "primary" ? -1 : right.role === "primary" ? 1 : 0,
    );
    return nodes.map((node) => `http://${node.privateIp}:${cluster.patroniPort}`);
  }

  /** Patroni's base URL on the primary declared in the cluster file (writes go there; Patroni forwards as needed). */
  private primaryBase(cluster: DataCluster): string {
    const [base] = this.bases(cluster);
    if (base === undefined)
      throw new RunwayUnresolvedError(`cluster ${cluster.key}: no node declared`);
    return base;
  }

  /** The Authorization header for a write; refused when the cluster file names no Patroni password. */
  private writeHeaders(rawCluster: DataCluster): Record<string, string> {
    const cluster = selfHostedOf(rawCluster);
    const name = cluster.admin.secrets.patroniPassword;
    if (name === undefined)
      throw new RunwayUnresolvedError(
        `cluster ${cluster.key}: admin.secrets.patroniPassword names no job variable, so Patroni's REST API refuses writes`,
      );
    const token = Buffer.from(`${PATRONI_USER}:${secretOf(this.env, name)}`).toString("base64");
    return { authorization: `Basic ${token}` };
  }

  /** The first node that answers `GET <path>`; refused when none does. */
  private async read(cluster: DataCluster, path: string): Promise<Record<string, unknown>> {
    const failures: string[] = [];
    for (const base of this.bases(cluster))
      try {
        const { body } = await requestJson(this.fetch, {
          what: `Patroni ${path}`,
          method: "GET",
          url: `${base}${path}`,
          headers: {},
        });
        return body;
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
      }
    throw new RunwayUnresolvedError(
      `cluster ${cluster.key}: no Patroni node answered ${path} (${failures.join("; ")})`,
    );
  }

  /** The members of the cluster as Patroni reports them. */
  private async members(cluster: DataCluster): Promise<PatroniMember[]> {
    const body = await this.read(cluster, "/cluster");
    return Array.isArray(body["members"]) ? (body["members"] as PatroniMember[]) : [];
  }
}
