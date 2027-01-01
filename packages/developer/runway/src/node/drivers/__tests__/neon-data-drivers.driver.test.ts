/**
 * Stackra file contract:
 * Purpose: unit tests for `NeonDatabaseProvisionerDriver`, `NeonDatabaseClusterDriver`, `CloudflareHyperdriveConfigsDriver`
 *          with a direct Neon origin, and `dataPortsOf` for `driver: "neon"`, all against a stateful mocked Neon REST
 *          API v2 and Cloudflare API.
 * Boundary: test only; no real network calls or credentials.
 * Runtime: node (vitest)
 * Governing contract: ADR 0544 (decisions 6 to 10; proposed, STA-3616); ADR 0542 (decision 3); ADR 0238; ADR 0022.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { applyData } from "#core/functions/apply-data.function";
import { parseDataCluster } from "#core/functions/parse-data-cluster.function";
import { parseDataDatabase } from "#core/functions/parse-data-database.function";
import { planData } from "#core/functions/plan-data.function";
import { readDataLive } from "#core/functions/read-data-live.function";
import type { NeonDataCluster } from "#core/types/neon-data-cluster.type";
import type { DataDeclaration } from "#core/types/data-declaration.type";
import { CloudflareHyperdriveConfigsDriver } from "#node/drivers/cloudflare-hyperdrive-configs.driver";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import { NeonDatabaseClusterDriver } from "#node/drivers/neon-database-cluster.driver";
import { NeonDatabaseProvisionerDriver } from "#node/drivers/neon-database-provisioner.driver";
import { dataPortsOf } from "#node/functions/data-ports-of.function";

interface MockNeonState {
  projects: { id: string; name: string; region_id: string; pg_version: number }[];
  branches: { id: string; project_id: string; name: string }[];
  endpoints: { id: string; project_id: string; branch_id: string; host: string; type: string; current_state: string }[];
  databases: { project_id: string; branch_id: string; name: string; owner_name: string }[];
  roles: { project_id: string; branch_id: string; name: string }[];
  hyperdrives: {
    id: string;
    name: string;
    origin: Record<string, unknown>;
    caching: { disabled: boolean };
    origin_connection_limit: number;
  }[];
  passwordCounter: number;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function createMockFetch(state: MockNeonState): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    const json = jsonResponse;

    // Cloudflare Hyperdrive API
    if (url.startsWith("https://api.cloudflare.com/client/v4/accounts/")) {
      if (method === "GET") return json({ success: true, result: state.hyperdrives });
      if (method === "POST") {
        const created = {
          id: `hd-${state.hyperdrives.length + 1}`,
          name: String(body["name"]),
          origin: body["origin"] as Record<string, unknown>,
          caching: body["caching"] as { disabled: boolean },
          origin_connection_limit: Number(body["origin_connection_limit"]),
        };
        state.hyperdrives.push(created);
        return json({ success: true, result: created });
      }
      if (method === "PUT") {
        const id = url.split("/").pop() ?? "";
        const idx = state.hyperdrives.findIndex((h) => h.id === id);
        const updated = {
          id,
          name: String(body["name"]),
          origin: body["origin"] as Record<string, unknown>,
          caching: body["caching"] as { disabled: boolean },
          origin_connection_limit: Number(body["origin_connection_limit"]),
        };
        if (idx >= 0) state.hyperdrives[idx] = updated;
        return json({ success: true, result: updated });
      }
      if (method === "DELETE") return json({ success: true, result: {} });
    }

    // Neon REST API v2
    const path = new URL(url).pathname.replace(/^\/api\/v2/, "");

    if (path === "/projects" && method === "GET") return json({ projects: state.projects });
    if (path === "/projects" && method === "POST") {
      const spec = body["project"] as { name: string; region_id: string; pg_version: number };
      const project = {
        id: `proj-${spec.name}`,
        name: spec.name,
        region_id: spec.region_id,
        pg_version: spec.pg_version,
      };
      state.projects.push(project);
      const branch = { id: "br-main", project_id: project.id, name: "main" };
      state.branches.push(branch);
      state.endpoints.push({
        id: "ep-main",
        project_id: project.id,
        branch_id: branch.id,
        host: `ep-${spec.name}.${spec.region_id}.aws.neon.tech`,
        type: "read_write",
        current_state: "active",
      });
      return json({ project, branch }, 201);
    }

    const projectGet = /^\/projects\/([^/]+)$/.exec(path);
    if (projectGet !== null && method === "GET") {
      const found = state.projects.find((p) => p.id === projectGet[1]);
      return found === undefined ? json({ message: "not found" }, 404) : json({ project: found });
    }

    const branchesMatch = /^\/projects\/([^/]+)\/branches$/.exec(path);
    if (branchesMatch !== null && method === "GET")
      return json({ branches: state.branches.filter((b) => b.project_id === branchesMatch[1]) });

    const endpointsMatch = /^\/projects\/([^/]+)\/branches\/([^/]+)\/endpoints$/.exec(path);
    if (endpointsMatch !== null && method === "GET")
      return json({
        endpoints: state.endpoints.filter(
          (e) => e.project_id === endpointsMatch[1] && e.branch_id === endpointsMatch[2],
        ),
      });

    const dbsMatch = /^\/projects\/([^/]+)\/branches\/([^/]+)\/databases$/.exec(path);
    if (dbsMatch !== null && method === "GET")
      return json({
        databases: state.databases.filter(
          (d) => d.project_id === dbsMatch[1] && d.branch_id === dbsMatch[2],
        ),
      });
    if (dbsMatch !== null && method === "POST") {
      const db = body["database"] as { name: string; owner_name: string };
      state.databases.push({
        project_id: dbsMatch[1] ?? "",
        branch_id: dbsMatch[2] ?? "",
        name: db.name,
        owner_name: db.owner_name,
      });
      return json({ database: db }, 201);
    }

    const dbDelete = /^\/projects\/([^/]+)\/branches\/([^/]+)\/databases\/([^/]+)$/.exec(path);
    if (dbDelete !== null && method === "DELETE") {
      state.databases = state.databases.filter(
        (d) => !(d.project_id === dbDelete[1] && d.branch_id === dbDelete[2] && d.name === dbDelete[3]),
      );
      return json({ database: { name: dbDelete[3] } });
    }

    const rolesMatch = /^\/projects\/([^/]+)\/branches\/([^/]+)\/roles$/.exec(path);
    if (rolesMatch !== null && method === "GET")
      return json({
        roles: state.roles.filter(
          (r) => r.project_id === rolesMatch[1] && r.branch_id === rolesMatch[2],
        ),
      });
    if (rolesMatch !== null && method === "POST") {
      const role = body["role"] as { name: string };
      state.roles.push({ project_id: rolesMatch[1] ?? "", branch_id: rolesMatch[2] ?? "", name: role.name });
      state.passwordCounter += 1;
      return json({ role: { name: role.name, password: `neon-pw-${state.passwordCounter}` } }, 201);
    }

    const resetMatch = /^\/projects\/([^/]+)\/branches\/([^/]+)\/roles\/([^/]+)\/reset_password$/.exec(path);
    if (resetMatch !== null && method === "POST") {
      state.passwordCounter += 1;
      return json({ role: { name: resetMatch[3], password: `neon-pw-${state.passwordCounter}` } });
    }

    const roleDelete = /^\/projects\/([^/]+)\/branches\/([^/]+)\/roles\/([^/]+)$/.exec(path);
    if (roleDelete !== null && method === "DELETE") {
      state.roles = state.roles.filter(
        (r) => !(r.project_id === roleDelete[1] && r.branch_id === roleDelete[2] && r.name === roleDelete[3]),
      );
      return json({ role: { name: roleDelete[3] } });
    }

    return json({ message: `unhandled ${method} ${url}` }, 404);
  }) as typeof fetch;
}

const CLUSTER = parseDataCluster(
  {
    key: "eu-neon",
    driver: "neon",
    project: "organza",
    region: "eu",
    jurisdiction: "eu",
    computeUnits: { min: 0.25, max: 2 },
    suspendTimeout: 300,
    apiKey: "NEON_API_KEY",
  },
  "eu-neon",
) as NeonDataCluster;

const DATABASE = parseDataDatabase(
  "pos-db",
  {
    database: "pos",
    cluster: { production: "eu-neon" },
    region: "eu",
    schemas: ["app"],
    extensions: ["pgcrypto"],
    hyperdrive: { enabled: true, originConnectionLimit: 20 },
    vault: { project: "organza-prod", path: "/runtime/data/pos-db" },
  },
  "pos-db",
);

const DECLARATION: DataDeclaration = {
  cluster: CLUSTER,
  databases: [DATABASE],
  environment: "production",
  vaultEnvironment: "prod",
};

const ENV = {
  NEON_API_KEY: "test-neon-token",
  CLOUDFLARE_ACCOUNT_ID: "cf-acct-1",
  CLOUDFLARE_API_TOKEN: "cf-token-1",
};

describe("Neon data drivers end-to-end (mocked Neon API v2 + Hyperdrive)", () => {
  it("plans, provisions, wires direct/pooled URLs and Hyperdrive, and is idempotent on re-run", async () => {
    const state: MockNeonState = {
      projects: [],
      branches: [],
      endpoints: [],
      databases: [],
      roles: [],
      hyperdrives: [],
      passwordCounter: 0,
    };
    const mockFetch = createMockFetch(state);

    const provisioner = new NeonDatabaseProvisionerDriver(CLUSTER);
    provisioner.env = ENV;
    provisioner.fetch = mockFetch;

    const clusterDriver = new NeonDatabaseClusterDriver();
    clusterDriver.env = ENV;
    clusterDriver.fetch = mockFetch;

    const hyperdrive = new CloudflareHyperdriveConfigsDriver();
    hyperdrive.env = ENV;
    hyperdrive.fetch = mockFetch;

    const vaultMap = new Map<string, Map<string, string>>();
    const vault = {
      write: async (path: string, name: string, value: string): Promise<void> => {
        let bucket = vaultMap.get(path);
        if (bucket === undefined) {
          bucket = new Map<string, string>();
          vaultMap.set(path, bucket);
        }
        bucket.set(name, value);
      },
    } as VaultWriter;
    const ports = { provisioner, cluster: clusterDriver, vault, hyperdrive };

    // 1. Initial live read & plan (project does not exist yet).
    const live1 = await readDataLive(DECLARATION, ports);
    expect(live1.databases["pos_production"]?.exists).toBe(false);
    const plan1 = planData(DECLARATION, live1);
    expect(plan1.refused).toBe(false);
    expect(plan1.lines.length).toBeGreaterThan(0);

    // 2. First apply: creates project, branch, roles, database, vault secrets, and Hyperdrive.
    const logs: string[] = [];
    const report1 = await applyData(DECLARATION, live1, ports, { log: (line) => logs.push(line) });
    expect(report1.applied).toBe(true);
    expect(state.projects).toHaveLength(1);
    expect(state.projects[0]?.region_id).toBe("aws-eu-central-1");
    expect(state.databases.map((d) => d.name)).toEqual(["pos_production"]);
    expect(report1.hyperdrive).toEqual([{ id: "hd-1", name: "pos-production" }]);

    // Verify Hyperdrive uses Neon's DIRECT host on port 5432 with caching OFF and no Access credentials.
    expect(state.hyperdrives).toHaveLength(1);
    expect(state.hyperdrives[0]?.caching).toEqual({ disabled: true });
    expect(state.hyperdrives[0]?.origin["host"]).toBe("ep-organza.aws-eu-central-1.aws.neon.tech");
    expect(state.hyperdrives[0]?.origin["port"]).toBe(5432);
    expect(state.hyperdrives[0]?.origin["access_client_id"]).toBeUndefined();

    // Verify direct vs pooled connection URIs written to vault.
    const migratorUrl = vaultMap.get("/runtime/data/pos-db/migrator")?.get("DATABASE_DIRECT_URL");
    const appUrl = vaultMap.get("/runtime/data/pos-db/app")?.get("DATABASE_URL");
    const hdUrl = vaultMap.get("/runtime/data/pos-db/hd")?.get("POS_DB_HD_URL");
    expect(migratorUrl).toContain("@ep-organza.aws-eu-central-1.aws.neon.tech:5432/pos_production?sslmode=require");
    expect(hdUrl).toContain("@ep-organza.aws-eu-central-1.aws.neon.tech:5432/pos_production?sslmode=require");
    expect(appUrl).toContain("@ep-organza-pooler.aws-eu-central-1.aws.neon.tech:5432/pos_production?sslmode=require");

    // Passwords must never leak into logs.
    expect(logs.join("\n")).not.toContain("neon-pw-");

    // 3. Second live read, plan, and apply: idempotent (0 changes, 0 rotations).
    const live2 = await readDataLive(DECLARATION, ports);
    expect(live2.cluster?.endpointHost).toBe("ep-organza.aws-eu-central-1.aws.neon.tech");
    expect(live2.databases["pos_production"]?.exists).toBe(true);
    const plan2 = planData(DECLARATION, live2);
    expect(plan2.refused).toBe(false);
    expect(plan2.lines).toEqual([]);

    const report2 = await applyData(DECLARATION, live2, ports);
    expect(report2.applied).toBe(true);
    expect(report2.rotations).toEqual([]);
    expect(report2.outcomes.every((o) => o.status === "unchanged")).toBe(true);

    // 4. Health check reports up without throwing.
    const health = await clusterDriver.health(CLUSTER);
    expect(health.status).toBe("up");
  });

  it("refuses self-hosted cluster operations on NeonDatabaseClusterDriver and guards dropDatabase", async () => {
    const state: MockNeonState = {
      projects: [{ id: "proj-organza", name: "organza", region_id: "aws-eu-central-1", pg_version: 17 }],
      branches: [{ id: "br-main", project_id: "proj-organza", name: "main" }],
      endpoints: [
        {
          id: "ep-main",
          project_id: "proj-organza",
          branch_id: "br-main",
          host: "ep-organza.aws-eu-central-1.aws.neon.tech",
          type: "read_write",
          current_state: "active",
        },
      ],
      databases: [{ project_id: "proj-organza", branch_id: "br-main", name: "pos_production", owner_name: "pos_production_owner" }],
      roles: [{ project_id: "proj-organza", branch_id: "br-main", name: "pos_production_app_a" }],
      hyperdrives: [],
      passwordCounter: 0,
    };
    const mockFetch = createMockFetch(state);

    const clusterDriver = new NeonDatabaseClusterDriver();
    expect(() => clusterDriver.render(CLUSTER, [DATABASE])).toThrow(RunwayInvalidError);
    expect(() => clusterDriver.importInventory("all: {}")).toThrow(RunwayInvalidError);
    await expect(clusterDriver.applySettings(CLUSTER, [])).rejects.toThrow(RunwayInvalidError);
    await expect(
      clusterDriver.switchover(CLUSTER, { cluster: "eu-neon", name: "ep-main" }),
    ).rejects.toThrow(RunwayInvalidError);

    const provisioner = new NeonDatabaseProvisionerDriver(CLUSTER);
    provisioner.env = ENV;
    provisioner.fetch = mockFetch;

    const ref = {
      cluster: "eu-neon",
      region: "eu" as const,
      environment: "production",
      resource: "pos-db",
      database: "pos_production",
    };

    // Guarded drop refuses under deletionProtection or wrong confirmation.
    await expect(
      provisioner.dropDatabase({ ...ref, deletionProtection: true }, { name: "pos_production" }),
    ).rejects.toThrow(RunwayUnresolvedError);
    await expect(
      provisioner.dropDatabase({ ...ref, deletionProtection: false }, { name: "wrong" }),
    ).rejects.toThrow(RunwayUnresolvedError);

    // Succeeds when protection is off and confirmation matches.
    const dropped = await provisioner.dropDatabase(
      { ...ref, deletionProtection: false },
      { name: "pos_production" },
    );
    expect(dropped.status).toBe("altered");
    expect(state.databases).toHaveLength(0);

    // retireCredentials deletes the alternate role.
    const retired = await provisioner.retireCredentials(
      {
        ...ref,
        role: "pos_production_app",
        kind: "app",
        endpoint: { hosts: [], port: 5432 },
      },
      "a",
    );
    expect(retired.status).toBe("altered");
    expect(state.roles).toHaveLength(0);
  });

  it("wires Neon drivers in dataPortsOf", () => {
    const ports = dataPortsOf(CLUSTER, ENV);
    expect(ports.provisioner.driver).toBe("neon");
    expect(ports.cluster?.driver).toBe("neon");
    expect(ports.hyperdrive?.driver).toBe("cloudflare-api");
    expect(ports.backups).toBeUndefined();
  });
});
