/**
 * Stackra file contract:
 * Purpose: `NeonDatabaseClusterDriver`, the `neon` driver of the `DatabaseCluster` port (ADR 0544, ADR 0238):
 *          inspects a Neon project, branch and read-write endpoint through Neon's REST API v2, exposing the resolved
 *          direct (`endpointHost`) and pooled (`pooledEndpointHost`) hostnames for Hyperdrive and status reporting,
 *          and reports cluster health without throwing.
 * Boundary: reads credentials by NAME from `this.env` (`cluster.apiKey`, default `NEON_API_KEY`); never logs or
 *           returns a secret. Uses injectable `fetch` so tests mock the Neon API without network traffic. Self-hosted
 *           operations (`render`, `importInventory`, `applySettings`, `scheduleRestart`, `switchover`) throw
 *           `RunwayInvalidError` because Neon manages server parameters, restarts and failover.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 4, 8; proposed, STA-3616); ADR 0238 (decision 1); ADR 0173; ADR 0263.
 */
import { Driver } from "@stackra/container";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { DatabaseCluster } from "#core/ports/database-cluster.port";
import type { ClusterImport } from "#core/types/cluster-import.type";
import type { ClusterRender } from "#core/types/cluster-render.type";
import type { ClusterState } from "#core/types/cluster-state.type";
import type { DataCluster } from "#core/types/data-cluster.type";
import type { NeonDataCluster } from "#core/types/neon-data-cluster.type";
import type { DataClusterHealth } from "#core/types/data-cluster-health.type";
import type { DataDatabase } from "#core/types/data-database.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { MaintenanceWindow } from "#core/types/maintenance-window.type";
import type { NodeRef } from "#core/types/node-ref.type";
import type { SettingChange } from "#core/types/setting-change.type";
import type { SettingsOutcome } from "#core/types/settings-outcome.type";
import type { SwitchoverRecord } from "#core/types/switchover-record.type";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Neon REST API v2 root. */
const NEON_API = "https://console.neon.tech/api/v2";

/** Neon project shape from API v2. */
interface NeonProject {
  readonly id?: unknown;
  readonly name?: unknown;
  readonly pg_version?: unknown;
  readonly region_id?: unknown;
}

/** Neon branch shape from API v2. */
interface NeonBranch {
  readonly id?: unknown;
  readonly name?: unknown;
  readonly primary?: unknown;
  readonly default?: unknown;
  readonly current_state?: unknown;
}

/** Neon endpoint shape from API v2. */
interface NeonEndpoint {
  readonly id?: unknown;
  readonly host?: unknown;
  readonly type?: unknown;
  readonly current_state?: unknown;
}

/** Computes Neon's pooled hostname from a direct endpoint hostname. */
function pooledHostOf(directHost: string): string {
  return directHost.includes("-pooler.")
    ? directHost
    : directHost.replace(/^([^.]+)./, "$1-pooler.");
}

/** Asserts that `cluster` uses the `neon` driver. */
function assertNeon(cluster: DataCluster): NeonDataCluster {
  if (cluster.driver !== "neon")
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: `expected neon, got ${cluster.driver}` },
    ]);
  return cluster;
}

/**
 * Managed Neon cluster inspection and health over Neon REST API v2.
 *
 * @example
 * const clusterDriver = new NeonDatabaseClusterDriver();
 * const state = await clusterDriver.inspect(neonCluster);
 */
export class NeonDatabaseClusterDriver extends Driver(DatabaseCluster) {
  /** The driver's name. */
  readonly driver: string = "neon";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  // oxlint-disable-next-line stackra/no-raw-fetch -- API driver injects fetch for testing, matching CloudflareHyperdriveConfigsDriver
  fetch: typeof fetch = globalThis.fetch;

  /** Refused: Pigsty and OpenTofu files apply to self-hosted clusters only. */
  override render(cluster: DataCluster, _databases: readonly DataDatabase[]): ClusterRender {
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      {
        path: "driver",
        message: "Pigsty and OpenTofu rendering applies to self-hosted clusters only, not neon",
      },
    ]);
  }

  /** Refused: Pigsty inventory import applies to self-hosted clusters only. */
  override importInventory(_inventory: string): ClusterImport {
    throw new RunwayInvalidError("neon cluster", [
      {
        path: "driver",
        message: "Pigsty inventory import applies to self-hosted clusters only, not neon",
      },
    ]);
  }

  /** Live facts of the Neon project, branch and read-write endpoint. */
  override async inspect(cluster: DataCluster): Promise<ClusterState> {
    const neon = assertNeon(cluster);
    const headers = this.headers(neon);
    const project = await this.findProject(neon, headers);
    if (project === undefined || typeof project.id !== "string")
      return { nodes: [], settings: {} };

    const branch = await this.findBranch(project.id, neon.branch, headers);
    if (branch === undefined || typeof branch.id !== "string")
      return {
        ...(project.pg_version === undefined ? {} : { postgresVersion: String(project.pg_version) }),
        nodes: [],
        settings: {},
      };

    const { body: epBody } = await requestJson(this.fetch, {
      what: `Neon: list endpoints for ${project.id}/${branch.id}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(project.id)}/branches/${encodeURIComponent(branch.id)}/endpoints`,
      headers,
    });
    const endpoints = Array.isArray(epBody["endpoints"])
      ? (epBody["endpoints"] as NeonEndpoint[])
      : [];
    const primary =
      endpoints.find((ep) => ep.type === "read_write") ?? endpoints[0];
    const directHost = typeof primary?.host === "string" ? primary.host : undefined;
    const leader = typeof primary?.id === "string" ? primary.id : undefined;

    return {
      ...(project.pg_version === undefined ? {} : { postgresVersion: String(project.pg_version) }),
      ...(leader === undefined ? {} : { leader }),
      ...(directHost === undefined
        ? {}
        : { endpointHost: directHost, pooledEndpointHost: pooledHostOf(directHost) }),
      nodes: endpoints.map((ep) => ({
        name: typeof ep.id === "string" ? ep.id : "endpoint",
        role: ep.type === "read_write" ? ("leader" as const) : ("replica" as const),
        state: typeof ep.current_state === "string" ? ep.current_state : "unknown",
        pendingRestart: false,
      })),
      settings: {},
    };
  }

  /** Refused: Neon manages server parameters automatically. */
  override async applySettings(
    cluster: DataCluster,
    _changes: readonly SettingChange[],
  ): Promise<SettingsOutcome> {
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: "Neon manages server parameters; applySettings is not supported" },
    ]);
  }

  /** Refused: Neon manages compute restarts automatically. */
  override async scheduleRestart(
    cluster: DataCluster,
    _window: MaintenanceWindow,
  ): Promise<EnsureOutcome> {
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      {
        path: "driver",
        message: "Neon manages compute lifecycle; scheduleRestart is not supported",
      },
    ]);
  }

  /** Refused: Neon manages failover automatically. */
  override async switchover(
    cluster: DataCluster,
    _target: NodeRef,
  ): Promise<SwitchoverRecord> {
    throw new RunwayInvalidError(`cluster ${cluster.key}`, [
      { path: "driver", message: "Neon manages failover; switchover is not supported" },
    ]);
  }

  /** Health of the Neon project, branch and read-write endpoint; never throws. */
  override async health(cluster: DataCluster): Promise<DataClusterHealth> {
    try {
      const state = await this.inspect(cluster);
      const hasEndpoint = state.endpointHost !== undefined && state.endpointHost !== "";
      return {
        status: hasEndpoint ? "up" : "down",
        checks: [
          {
            name: "neon-endpoint",
            status: hasEndpoint ? "up" : "down",
            detail: hasEndpoint
              ? `${state.endpointHost} (pg ${state.postgresVersion ?? "unknown"})`
              : "project, branch or read-write endpoint not found",
          },
        ],
      };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return {
        status: "down",
        checks: [{ name: "neon-api", status: "down", detail }],
      };
    }
  }

  /** Bearer auth header read from `this.env` by NAME. */
  private headers(cluster: NeonDataCluster): Record<string, string> {
    return { authorization: `Bearer ${secretOf(this.env, cluster.apiKey)}` };
  }

  /** Finds a Neon project by id or name. */
  private async findProject(
    cluster: NeonDataCluster,
    headers: Readonly<Record<string, string>>,
  ): Promise<NeonProject | undefined> {
    const query =
      cluster.orgId === undefined ? "" : `?org_id=${encodeURIComponent(cluster.orgId)}`;
    const { body } = await requestJson(this.fetch, {
      what: `Neon: list projects for ${cluster.key}`,
      method: "GET",
      url: `${NEON_API}/projects${query}`,
      headers,
    });
    const projects = Array.isArray(body["projects"]) ? (body["projects"] as NeonProject[]) : [];
    const match = projects.find(
      (project) => project.id === cluster.project || project.name === cluster.project,
    );
    if (match !== undefined) return match;
    const direct = await requestJson(this.fetch, {
      what: `Neon: get project ${cluster.project}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(cluster.project)}`,
      headers,
      accept: [404],
    });
    if (direct.status === 404) return undefined;
    const project = direct.body["project"] as NeonProject | undefined;
    if (project === undefined)
      throw new RunwayUnresolvedError(`Neon: project ${cluster.project} answered no project body`);
    return project;
  }

  /** Finds a Neon branch by name or id. */
  private async findBranch(
    projectId: string,
    branchName: string,
    headers: Readonly<Record<string, string>>,
  ): Promise<NeonBranch | undefined> {
    const { body } = await requestJson(this.fetch, {
      what: `Neon: list branches for ${projectId}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(projectId)}/branches`,
      headers,
    });
    const branches = Array.isArray(body["branches"]) ? (body["branches"] as NeonBranch[]) : [];
    return branches.find((branch) => branch.name === branchName || branch.id === branchName);
  }
}
