/**
 * Stackra file contract:
 * Purpose: `NeonDatabaseProvisionerDriver`, the `neon` driver of the `DatabaseProvisioner` port (ADR 0544, ADR 0238):
 *          provisions and inspects Postgres databases and login roles on a managed Neon cluster through the Neon REST
 *          API v2 (`/api/v2`). Ensures the project (creating it when missing), the branch, the read-write endpoint, the
 *          owner role, the database, and the login role alternates (`app`, `migrator`, `hd`, `ro`, `analytics`).
 *          `rotateCredentials` resets the alternate role's password through Neon's API, builds the DIRECT (non-pooled)
 *          libpq URI for `migrator` and `hd` (ADR 0542 decision 3) and the POOLED libpq URI for `app`, `ro` and
 *          `analytics`, and writes them straight to `VaultWriter` without logging or returning a secret.
 * Boundary: reads `cluster.apiKey` by NAME from `this.env`; uses injectable `fetch` for testing. Neon REST API v2
 *           manages projects, branches, endpoints, databases and login roles (all Neon API roles belong to
 *           `neon_superuser`); SQL-level schemas, extensions, per-role settings and fine-grained grants are not exposed
 *           over Neon's REST API, so `ensureSchema`, `ensureExtension` (after checking `allowlist`) and `grant` answer
 *           `unchanged`.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 6 to 10; Contract; proposed, STA-3616); ADR 0542 (decision 3); ADR 0238;
 *                     ADR 0173; ADR 0263.
 */
import { Driver } from "@stackra/container";

import { NEON_REGION_FOR_KEY } from "#core/constants/neon-region-for-key.constant";
import { DATA_DEFAULTS } from "#core/constants/data-defaults.constant";
import { DataRoleKind } from "#core/enums/data-role-kind.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { assertExtensionAllowed } from "#core/functions/assert-extension-allowed.function";
import { dataManagedComment } from "#core/functions/data-managed-comment.function";
import { dataSecretNames } from "#core/functions/data-secret-names.function";
import { DatabaseProvisioner } from "#core/ports/database-provisioner.port";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { NeonDataCluster } from "#core/types/neon-data-cluster.type";
import type { DataRoleRef } from "#core/types/data-role-ref.type";
import type { DatabaseRef } from "#core/types/database-ref.type";
import type { DatabaseSpec } from "#core/types/database-spec.type";
import type { DatabaseState } from "#core/types/database-state.type";
import type { DeletionConfirmation } from "#core/types/deletion-confirmation.type";
import type { EnsureOutcome } from "#core/types/ensure-outcome.type";
import type { ExtensionSpec } from "#core/types/extension-spec.type";
import type { GrantSpec } from "#core/types/grant-spec.type";
import type { RoleSpec } from "#core/types/role-spec.type";
import type { RotationRecord } from "#core/types/rotation-record.type";
import type { SchemaSpec } from "#core/types/schema-spec.type";
import type { VaultTarget } from "#core/types/vault-target.type";
import { requestJson } from "#node/functions/request-json.function";
import { secretOf } from "#node/functions/secret-of.function";

/** Neon REST API v2 root. */
const NEON_API = "https://console.neon.tech/api/v2";

/** Role kinds that receive Neon's pooled endpoint URI; `migrator` and `hd` always receive the DIRECT URI. */
const POOLED_KINDS = new Set<DataRoleKind>([
  DataRoleKind.App,
  DataRoleKind.Ro,
  DataRoleKind.Analytics,
]);

interface NeonProject {
  readonly id?: unknown;
  readonly name?: unknown;
}

interface NeonBranch {
  readonly id?: unknown;
  readonly name?: unknown;
}

interface NeonEndpoint {
  readonly id?: unknown;
  readonly host?: unknown;
  readonly type?: unknown;
}

interface NeonDatabase {
  readonly id?: unknown;
  readonly name?: unknown;
  readonly owner_name?: unknown;
}

interface NeonRole {
  readonly name?: unknown;
  readonly password?: unknown;
  readonly protected?: unknown;
}

/** Resolved Neon coordinates for a cluster. */
interface ResolvedBranch {
  readonly projectId: string;
  readonly branchId: string;
  readonly directHost: string;
  readonly pooledHost: string;
}

/** Computes Neon's pooled hostname from a direct endpoint hostname. */
function pooledHostOf(directHost: string): string {
  return directHost.includes("-pooler.")
    ? directHost
    : directHost.replace(/^([^.]+)./, "$1-pooler.");
}

/** Builds a libpq TLS URI with percent-encoded user and password. */
function neonConnectionUri(
  user: string,
  password: string,
  host: string,
  database: string,
): string {
  return `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:5432/${encodeURIComponent(database)}?sslmode=require`;
}

/**
 * Managed Neon Postgres provisioner over Neon REST API v2.
 *
 * @example
 * const provisioner = new NeonDatabaseProvisionerDriver(neonCluster);
 * await provisioner.ensureDatabase(specs.database);
 */
export class NeonDatabaseProvisionerDriver extends Driver(DatabaseProvisioner) {
  /** The driver's name. */
  readonly driver: string = "neon";

  /** The job's environment; a test replaces it. */
  env: Readonly<Record<string, string | undefined>> = process.env;

  /** `fetch`; a test replaces it. */
  // oxlint-disable-next-line stackra/no-raw-fetch -- API driver injects fetch for testing, matching CloudflareHyperdriveConfigsDriver
  fetch: typeof fetch = globalThis.fetch;

  /** Clock for rotation timestamps; a test replaces it. */
  now: () => Date = () => new Date();

  /** Tracks the last active alternate rotated per role within this process. */
  private readonly lastActive = new Map<string, "a" | "b">();

  constructor(private readonly cluster: NeonDataCluster) {
    super();
  }

  /** Ensures the Neon project, branch, owner role and database exist. */
  override async ensureDatabase(spec: DatabaseSpec): Promise<EnsureOutcome> {
    const steps: string[] = [];
    let created = false;
    const resolved = await this.ensureProjectAndBranch(steps);
    if (steps.length > 0) created = true;

    const roles = await this.listRoles(resolved.projectId, resolved.branchId);
    if (!roles.some((role) => role.name === spec.owner)) {
      await this.createRole(resolved.projectId, resolved.branchId, spec.owner);
      steps.push(`neon role create ${spec.owner}`);
      created = true;
    }

    const databases = await this.listDatabases(resolved.projectId, resolved.branchId);
    const existing = databases.find((db) => db.name === spec.database);
    if (existing === undefined) {
      await requestJson(this.fetch, {
        what: `Neon: create database ${spec.database}`,
        method: "POST",
        url: `${NEON_API}/projects/${encodeURIComponent(resolved.projectId)}/branches/${encodeURIComponent(resolved.branchId)}/databases`,
        headers: this.headers(),
        body: { database: { name: spec.database, owner_name: spec.owner } },
      });
      steps.push(`neon database create ${spec.database} (owner ${spec.owner})`);
      created = true;
    } else if (existing.owner_name !== spec.owner) {
      await requestJson(this.fetch, {
        what: `Neon: update database ${spec.database} owner`,
        method: "PATCH",
        url: `${NEON_API}/projects/${encodeURIComponent(resolved.projectId)}/branches/${encodeURIComponent(resolved.branchId)}/databases/${encodeURIComponent(spec.database)}`,
        headers: this.headers(),
        body: { database: { owner_name: spec.owner } },
      });
      steps.push(`neon database owner ${spec.database} -> ${spec.owner}`);
    }

    if (steps.length === 0) return { status: "unchanged", steps: [] };
    return { status: created ? "created" : "altered", steps };
  }

  /** No-op over Neon REST API v2: schemas are managed by migrations or a SQL session. */
  override async ensureSchema(_spec: SchemaSpec): Promise<EnsureOutcome> {
    return { status: "unchanged", steps: [] };
  }

  /** Ensures the owner role or enabled login alternates exist on the Neon branch. */
  override async ensureRole(spec: RoleSpec): Promise<EnsureOutcome> {
    const steps: string[] = [];
    const resolved = await this.ensureProjectAndBranch(steps);
    const roles = await this.listRoles(resolved.projectId, resolved.branchId);
    const names = new Set(
      roles.map((role) => (typeof role.name === "string" ? role.name : "")),
    );

    if (spec.kind === DataRoleKind.Owner) {
      if (!names.has(spec.role)) {
        await this.createRole(resolved.projectId, resolved.branchId, spec.role);
        steps.push(`neon role create ${spec.role}`);
      }
    } else if (spec.enabled) {
      for (const alternate of spec.alternates) {
        if (!names.has(alternate)) {
          await this.createRole(resolved.projectId, resolved.branchId, alternate);
          steps.push(`neon role create ${alternate}`);
        }
      }
    }

    if (steps.length === 0) return { status: "unchanged", steps: [] };
    return { status: "created", steps };
  }

  /** No-op over Neon REST API v2: Neon API roles belong to `neon_superuser`; fine-grained grants run via SQL. */
  override async grant(_spec: GrantSpec): Promise<EnsureOutcome> {
    return { status: "unchanged", steps: [] };
  }

  /** Validates the extension against the cluster's allowlist; installation runs via SQL/migrations on Neon. */
  override async ensureExtension(
    spec: ExtensionSpec,
    allowlist: readonly string[],
  ): Promise<EnsureOutcome> {
    assertExtensionAllowed(spec.name, allowlist);
    return { status: "unchanged", steps: [] };
  }

  /** Resets the next alternate's password through Neon's API and writes credentials to `vault`. */
  override async rotateCredentials(
    role: DataRoleRef,
    target: VaultTarget,
    vault: VaultWriter,
  ): Promise<RotationRecord> {
    const resolved = await this.ensureProjectAndBranch([]);
    const previous = this.lastActive.get(role.role) ?? null;
    const active: "a" | "b" = previous === "a" ? "b" : "a";
    const user = `${role.role}_${active}`;

    const roles = await this.listRoles(resolved.projectId, resolved.branchId);
    let password: string | undefined;
    if (!roles.some((entry) => entry.name === user)) {
      const created = await this.createRole(resolved.projectId, resolved.branchId, user);
      password = typeof created.password === "string" ? created.password : undefined;
    }
    if (password === undefined) {
      const { body } = await requestJson(this.fetch, {
        what: `Neon: reset password for ${user}`,
        method: "POST",
        url: `${NEON_API}/projects/${encodeURIComponent(resolved.projectId)}/branches/${encodeURIComponent(resolved.branchId)}/roles/${encodeURIComponent(user)}/reset_password`,
        headers: this.headers(),
      });
      const updated = body["role"] as NeonRole | undefined;
      password = typeof updated?.password === "string" ? updated.password : undefined;
    }
    if (password === undefined || password === "")
      throw new RunwayUnresolvedError(`Neon: role ${user} answered no password`);

    // ADR 0542 decision 3: migrator and Hyperdrive always receive the DIRECT (non-pooled) Neon URI.
    const host = POOLED_KINDS.has(role.kind) ? resolved.pooledHost : resolved.directHost;
    const url = neonConnectionUri(user, password, host, role.database);
    const names = dataSecretNames(role.resource, role.kind);
    const path = `${target.path}/${role.kind}`;
    const written: string[] = [names.user, names.password, names.url, ...names.aliases];

    await vault.write(path, names.user, user);
    await vault.write(path, names.password, password);
    await vault.write(path, names.url, url);
    for (const alias of names.aliases) await vault.write(path, alias, url);

    this.lastActive.set(role.role, active);
    const rotatedAt = this.now();
    const retireAfter = new Date(
      rotatedAt.getTime() + DATA_DEFAULTS.database.rotationGraceHours * 3_600_000,
    );
    return {
      role: role.role,
      vaultPath: `${target.project}/${target.environment}:${path}`,
      names: written,
      active,
      replaced: previous,
      rotatedAt: rotatedAt.toISOString(),
      retireAfter: retireAfter.toISOString(),
    };
  }

  /** Removes the replaced alternate role on Neon when it exists. */
  override async retireCredentials(
    role: DataRoleRef,
    alternate: "a" | "b",
  ): Promise<EnsureOutcome> {
    const resolved = await this.findProjectAndBranch();
    if (resolved === undefined) return { status: "unchanged", steps: [] };
    const user = `${role.role}_${alternate}`;
    const roles = await this.listRoles(resolved.projectId, resolved.branchId);
    if (!roles.some((entry) => entry.name === user)) return { status: "unchanged", steps: [] };
    await requestJson(this.fetch, {
      what: `Neon: delete role ${user}`,
      method: "DELETE",
      url: `${NEON_API}/projects/${encodeURIComponent(resolved.projectId)}/branches/${encodeURIComponent(resolved.branchId)}/roles/${encodeURIComponent(user)}`,
      headers: this.headers(),
      accept: [404],
    });
    return { status: "altered", steps: [`neon role delete ${user}`] };
  }

  /** Live state of `database` on Neon for plan and drift. */
  override async describe(database: DatabaseRef): Promise<DatabaseState> {
    const resolved = await this.findProjectAndBranch();
    if (resolved === undefined)
      return { exists: false, schemas: [], roles: [], extensions: [], grants: [] };

    const [databases, roles] = await Promise.all([
      this.listDatabases(resolved.projectId, resolved.branchId),
      this.listRoles(resolved.projectId, resolved.branchId),
    ]);
    const found = databases.find((db) => db.name === database.database);
    const liveRoles = roles
      .filter((role): role is NeonRole & { readonly name: string } => typeof role.name === "string")
      .map((role) => ({
        name: role.name,
        login: true,
        hasPassword: true,
        connectionLimit: -1,
        memberOf: [] as readonly string[],
        settings: {} as Readonly<Record<string, string>>,
        managed: true,
      }));
    if (found === undefined)
      return { exists: false, schemas: [], roles: liveRoles, extensions: [], grants: [] };

    return {
      exists: true,
      ...(typeof found.owner_name === "string" ? { owner: found.owner_name } : {}),
      connectionLimit: -1,
      comment: dataManagedComment(database.resource, database.environment),
      publicConnectRevoked: true,
      schemas: [],
      roles: liveRoles,
      extensions: [],
      grants: [],
    };
  }

  /** Guarded archive: refuses under deletion protection or wrong confirmation. */
  override async archiveDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    this.assertConfirmed("archive", database, confirm);
    return { status: "unchanged", steps: [] };
  }

  /** Guarded drop: deletes the database on Neon after checking protection and confirmation. */
  override async dropDatabase(
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): Promise<EnsureOutcome> {
    this.assertConfirmed("drop", database, confirm);
    const resolved = await this.findProjectAndBranch();
    if (resolved === undefined) return { status: "unchanged", steps: [] };
    const databases = await this.listDatabases(resolved.projectId, resolved.branchId);
    if (!databases.some((db) => db.name === database.database))
      return { status: "unchanged", steps: [] };
    await requestJson(this.fetch, {
      what: `Neon: drop database ${database.database}`,
      method: "DELETE",
      url: `${NEON_API}/projects/${encodeURIComponent(resolved.projectId)}/branches/${encodeURIComponent(resolved.branchId)}/databases/${encodeURIComponent(database.database)}`,
      headers: this.headers(),
      accept: [404],
    });
    return { status: "altered", steps: [`neon database delete ${database.database}`] };
  }

  /** Refuses archive/drop when deletion protection is on or confirmation does not repeat the live name. */
  private assertConfirmed(
    action: "archive" | "drop",
    database: DatabaseRef & { readonly deletionProtection: boolean },
    confirm: DeletionConfirmation,
  ): void {
    if (database.deletionProtection)
      throw new RunwayUnresolvedError(
        `database ${database.database}: cannot ${action} while deletionProtection is enabled`,
      );
    if (confirm.name !== database.database)
      throw new RunwayUnresolvedError(
        `database ${database.database}: ${action} confirmation must repeat "${database.database}"`,
      );
  }

  /** Bearer auth header read from `this.env` by NAME. */
  private headers(): Record<string, string> {
    return { authorization: `Bearer ${secretOf(this.env, this.cluster.apiKey)}` };
  }

  /** Resolves the Neon region id for project creation. */
  private neonRegion(): string {
    const region = this.cluster.neonRegion ?? NEON_REGION_FOR_KEY[this.cluster.region];
    if (region === undefined)
      throw new RunwayUnresolvedError(
        `cluster ${this.cluster.key}: region ${this.cluster.region} has no default Neon region`,
      );
    return region;
  }

  /** Finds an existing Neon project, branch and read-write endpoint without creating anything. */
  private async findProjectAndBranch(): Promise<ResolvedBranch | undefined> {
    const project = await this.findProject();
    if (project === undefined || typeof project.id !== "string") return undefined;
    const branch = await this.findBranch(project.id);
    if (branch === undefined || typeof branch.id !== "string") return undefined;
    const endpoint = await this.findEndpoint(project.id, branch.id);
    if (endpoint === undefined || typeof endpoint.host !== "string") return undefined;
    return {
      projectId: project.id,
      branchId: branch.id,
      directHost: endpoint.host,
      pooledHost: pooledHostOf(endpoint.host),
    };
  }

  /** Ensures the Neon project, branch and read-write endpoint exist, creating any missing piece. */
  private async ensureProjectAndBranch(steps: string[]): Promise<ResolvedBranch> {
    let project = await this.findProject();
    let projectId = typeof project?.id === "string" ? project.id : undefined;

    if (projectId === undefined) {
      const endpointSettings: Record<string, unknown> = {
        suspend_timeout_seconds: this.cluster.suspendTimeout,
        ...(this.cluster.computeUnits === undefined
          ? {}
          : {
              autoscaling_limit_min_cu: this.cluster.computeUnits.min,
              autoscaling_limit_max_cu: this.cluster.computeUnits.max,
            }),
      };
      const { body } = await requestJson(this.fetch, {
        what: `Neon: create project ${this.cluster.project}`,
        method: "POST",
        url: `${NEON_API}/projects`,
        headers: this.headers(),
        body: {
          project: {
            name: this.cluster.project,
            region_id: this.neonRegion(),
            pg_version: this.cluster.pgVersion,
            ...(this.cluster.orgId === undefined ? {} : { org_id: this.cluster.orgId }),
            default_endpoint_settings: endpointSettings,
          },
        },
      });
      project = body["project"] as NeonProject | undefined;
      projectId = typeof project?.id === "string" ? project.id : undefined;
      if (projectId === undefined)
        throw new RunwayUnresolvedError(
          `Neon: create project ${this.cluster.project} answered no project id`,
        );
      steps.push(`neon project create ${this.cluster.project} (${projectId})`);
    }

    let branch = await this.findBranch(projectId);
    let branchId = typeof branch?.id === "string" ? branch.id : undefined;
    if (branchId === undefined) {
      const { body } = await requestJson(this.fetch, {
        what: `Neon: create branch ${this.cluster.branch}`,
        method: "POST",
        url: `${NEON_API}/projects/${encodeURIComponent(projectId)}/branches`,
        headers: this.headers(),
        body: {
          branch: { name: this.cluster.branch },
          endpoints: [
            {
              type: "read_write",
              suspend_timeout_seconds: this.cluster.suspendTimeout,
              ...(this.cluster.computeUnits === undefined
                ? {}
                : {
                    autoscaling_limit_min_cu: this.cluster.computeUnits.min,
                    autoscaling_limit_max_cu: this.cluster.computeUnits.max,
                  }),
            },
          ],
        },
      });
      branch = body["branch"] as NeonBranch | undefined;
      branchId = typeof branch?.id === "string" ? branch.id : undefined;
      if (branchId === undefined)
        throw new RunwayUnresolvedError(
          `Neon: create branch ${this.cluster.branch} answered no branch id`,
        );
      steps.push(`neon branch create ${this.cluster.branch} (${branchId})`);
    }

    const endpoint = await this.findEndpoint(projectId, branchId);
    if (endpoint === undefined || typeof endpoint.host !== "string")
      throw new RunwayUnresolvedError(
        `Neon: branch ${this.cluster.branch} (${branchId}) has no read-write endpoint`,
      );

    return {
      projectId,
      branchId,
      directHost: endpoint.host,
      pooledHost: pooledHostOf(endpoint.host),
    };
  }

  /** Finds a project by id or name. */
  private async findProject(): Promise<NeonProject | undefined> {
    const query =
      this.cluster.orgId === undefined ? "" : `?org_id=${encodeURIComponent(this.cluster.orgId)}`;
    const { body } = await requestJson(this.fetch, {
      what: `Neon: list projects for ${this.cluster.key}`,
      method: "GET",
      url: `${NEON_API}/projects${query}`,
      headers: this.headers(),
    });
    const projects = Array.isArray(body["projects"]) ? (body["projects"] as NeonProject[]) : [];
    const match = projects.find(
      (project) => project.id === this.cluster.project || project.name === this.cluster.project,
    );
    if (match !== undefined) return match;
    const direct = await requestJson(this.fetch, {
      what: `Neon: get project ${this.cluster.project}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(this.cluster.project)}`,
      headers: this.headers(),
      accept: [404],
    });
    if (direct.status === 404) return undefined;
    return direct.body["project"] as NeonProject | undefined;
  }

  /** Finds the configured branch by name or id. */
  private async findBranch(projectId: string): Promise<NeonBranch | undefined> {
    const { body } = await requestJson(this.fetch, {
      what: `Neon: list branches for ${projectId}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(projectId)}/branches`,
      headers: this.headers(),
    });
    const branches = Array.isArray(body["branches"]) ? (body["branches"] as NeonBranch[]) : [];
    return branches.find(
      (branch) => branch.name === this.cluster.branch || branch.id === this.cluster.branch,
    );
  }

  /** Finds the read-write endpoint of a branch. */
  private async findEndpoint(
    projectId: string,
    branchId: string,
  ): Promise<NeonEndpoint | undefined> {
    const { body } = await requestJson(this.fetch, {
      what: `Neon: list endpoints for ${projectId}/${branchId}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(projectId)}/branches/${encodeURIComponent(branchId)}/endpoints`,
      headers: this.headers(),
    });
    const endpoints = Array.isArray(body["endpoints"])
      ? (body["endpoints"] as NeonEndpoint[])
      : [];
    return endpoints.find((ep) => ep.type === "read_write") ?? endpoints[0];
  }

  /** Lists all databases on a branch. */
  private async listDatabases(projectId: string, branchId: string): Promise<NeonDatabase[]> {
    const { body } = await requestJson(this.fetch, {
      what: `Neon: list databases for ${projectId}/${branchId}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(projectId)}/branches/${encodeURIComponent(branchId)}/databases`,
      headers: this.headers(),
    });
    return Array.isArray(body["databases"]) ? (body["databases"] as NeonDatabase[]) : [];
  }

  /** Lists all roles on a branch. */
  private async listRoles(projectId: string, branchId: string): Promise<NeonRole[]> {
    const { body } = await requestJson(this.fetch, {
      what: `Neon: list roles for ${projectId}/${branchId}`,
      method: "GET",
      url: `${NEON_API}/projects/${encodeURIComponent(projectId)}/branches/${encodeURIComponent(branchId)}/roles`,
      headers: this.headers(),
    });
    return Array.isArray(body["roles"]) ? (body["roles"] as NeonRole[]) : [];
  }

  /** Creates a role on a branch. */
  private async createRole(
    projectId: string,
    branchId: string,
    name: string,
  ): Promise<NeonRole> {
    const { body } = await requestJson(this.fetch, {
      what: `Neon: create role ${name}`,
      method: "POST",
      url: `${NEON_API}/projects/${encodeURIComponent(projectId)}/branches/${encodeURIComponent(branchId)}/roles`,
      headers: this.headers(),
      body: { role: { name } },
    });
    return (body["role"] as NeonRole | undefined) ?? { name };
  }
}
