/**
 * Stackra file contract:
 * Purpose: unit tests of Figentra Data's network and command drivers with fakes (ADR 0544 decisions 3, 7, 8, 11, 12):
 *          - `CloudflareHyperdriveConfigsDriver` creates a missing configuration (POST) and updates an existing one
 *            (PUT), always with caching disabled and the Access service token read by name; reads caching back as
 *            drift; and an API error never quotes the password;
 *          - `InfisicalVaultWriterDriver` logs in, finds the project by display name when the slug has a suffix,
 *            creates the folder chain, falls back from update to create, refuses a project it cannot see by
 *            naming the visible ones, and refuses a vault URL that is not https before any request (STA-3977 F9);
 *          - `PigstyDatabaseClusterDriver` reads Patroni's members and dynamic settings, patches settings with the
 *            Patroni password from the job, refuses a switchover to a replica beyond the RPO, and reports `down`
 *            instead of throwing when no node answers;
 *          - `PigstyDatabaseProvisionerDriver` runs Pigsty's per-object playbooks only for missing objects;
 *          - `PgbackrestDatabaseBackupsDriver` reads the repository's info JSON into the backup status.
 * Boundary: test only; fake `fetch` and command runners, no network, no database. The fake secrets are obvious
 *           placeholders.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 3, 7, 8, 11, 12; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";

import { euMain, payDeclaration } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { applyData } from "#core/functions/apply-data.function";
import { readDataLive } from "#core/functions/read-data-live.function";
import type { VaultWriter } from "#core/ports/vault-writer.port";
import type { HyperdriveSpec } from "#core/types/hyperdrive-spec.type";
import { CloudflareHyperdriveConfigsDriver } from "#node/drivers/cloudflare-hyperdrive-configs.driver";
import { InfisicalVaultWriterDriver } from "#node/drivers/infisical-vault-writer.driver";
import { MemoryDatabaseProvisionerDriver } from "#node/drivers/memory-database-provisioner.driver";
import { MemoryHyperdriveConfigsDriver } from "#node/drivers/memory-hyperdrive-configs.driver";
import { PgbackrestDatabaseBackupsDriver } from "#node/drivers/pgbackrest-database-backups.driver";
import { PigstyDatabaseClusterDriver } from "#node/drivers/pigsty-database-cluster.driver";
import { PigstyDatabaseProvisionerDriver } from "#node/drivers/pigsty-database-provisioner.driver";
import type { CommandRunner } from "#node/types/command-runner.type";

/** One recorded request. */
interface Seen {
  readonly method: string;
  readonly url: string;
  readonly body?: unknown;
  readonly authorization?: string;
}

/** A fake `fetch` answering by `<METHOD> <path>` prefix; records every request. */
function fakeFetch(routes: Record<string, { status?: number; body?: unknown } | (() => never)>): {
  fetch: typeof fetch;
  seen: Seen[];
} {
  const seen: Seen[] = [];
  const fetcher = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    const headers = (init?.headers ?? {}) as Record<string, string>;
    seen.push({
      method,
      url,
      ...(init?.body === undefined ? {} : { body: JSON.parse(String(init.body)) }),
      ...(headers["authorization"] === undefined
        ? {}
        : { authorization: headers["authorization"] }),
    });
    const path = new URL(url).pathname + new URL(url).search;
    const key = Object.keys(routes)
      .filter((route) => `${method} ${path}`.startsWith(route))
      .sort((left, right) => right.length - left.length)[0];
    const route = key === undefined ? { status: 404, body: { message: "no route" } } : routes[key];
    if (typeof route === "function") route();
    const answer = route as { status?: number; body?: unknown };
    return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 });
  }) as typeof fetch;
  return { fetch: fetcher, seen };
}

/** A Hyperdrive spec for the EU cluster. */
const SPEC: HyperdriveSpec = {
  name: "pay-main-production",
  originHost: "db-eu-main.tunnel.example.com",
  accessClientIdName: "DATA_EU_MAIN_ACCESS_CLIENT_ID",
  accessClientSecretName: "DATA_EU_MAIN_ACCESS_CLIENT_SECRET",
  database: "pay_production",
  user: "pay_production_hd_a",
  originConnectionLimit: 20,
  caching: false,
};

/** The job's environment the Cloudflare driver reads by name. */
const CLOUDFLARE_ENV = {
  CLOUDFLARE_ACCOUNT_ID: "acct",
  CLOUDFLARE_API_TOKEN: "token-placeholder",
  DATA_EU_MAIN_ACCESS_CLIENT_ID: "client-id-placeholder",
  DATA_EU_MAIN_ACCESS_CLIENT_SECRET: "client-secret-placeholder",
};

describe("CloudflareHyperdriveConfigsDriver", () => {
  it("creates a missing configuration with caching disabled", async () => {
    const { fetch, seen } = fakeFetch({
      "GET /client/v4/accounts/acct/hyperdrive/configs": { body: { result: [] } },
      "POST /client/v4/accounts/acct/hyperdrive/configs": { body: { result: { id: "hd-1" } } },
    });
    const driver = new CloudflareHyperdriveConfigsDriver();
    driver.env = CLOUDFLARE_ENV;
    driver.fetch = fetch;
    expect(await driver.ensure(SPEC, "role-password-placeholder")).toEqual({
      id: "hd-1",
      name: SPEC.name,
    });
    const post = seen.find((request) => request.method === "POST");
    expect(post?.body).toMatchObject({
      name: SPEC.name,
      caching: { disabled: true },
      origin_connection_limit: 20,
      origin: { host: SPEC.originHost, user: SPEC.user, access_client_id: "client-id-placeholder" },
    });
  });

  it("updates an existing configuration in place and reads caching on as drift", async () => {
    const { fetch, seen } = fakeFetch({
      "GET /client/v4/accounts/acct/hyperdrive/configs": {
        body: {
          result: [
            {
              id: "hd-9",
              name: SPEC.name,
              origin: { host: SPEC.originHost, database: "pay_production", user: "u" },
              caching: { disabled: false },
            },
          ],
        },
      },
      "PUT /client/v4/accounts/acct/hyperdrive/configs/hd-9": { body: { result: { id: "hd-9" } } },
    });
    const driver = new CloudflareHyperdriveConfigsDriver();
    driver.env = CLOUDFLARE_ENV;
    driver.fetch = fetch;
    expect((await driver.describe(SPEC.name))?.caching).toBe(true);
    await driver.ensure(SPEC, "role-password-placeholder");
    expect(
      seen.some(
        (request) =>
          request.method === "PUT" && (request.body as { caching: unknown }).caching !== undefined,
      ),
    ).toBe(true);
  });

  it("never quotes the password in an error", async () => {
    const { fetch } = fakeFetch({
      "GET /client/v4/accounts/acct/hyperdrive/configs": { body: { result: [] } },
      "POST /client/v4/accounts/acct/hyperdrive/configs": {
        status: 400,
        body: { errors: [{ message: "origin unreachable" }] },
      },
    });
    const driver = new CloudflareHyperdriveConfigsDriver();
    driver.env = CLOUDFLARE_ENV;
    driver.fetch = fetch;
    await expect(driver.ensure(SPEC, "role-password-placeholder")).rejects.toThrow(
      /HTTP 400 \(origin unreachable\)/,
    );
    await expect(driver.ensure(SPEC, "role-password-placeholder")).rejects.not.toThrow(
      /role-password-placeholder/,
    );
  });
});

describe("InfisicalVaultWriterDriver", () => {
  const env = {
    INFISICAL_API_URL: "https://vault.example.com",
    INFISICAL_CLIENT_ID: "id",
    INFISICAL_CLIENT_SECRET: "secret-placeholder",
  };

  it("finds the project by name, creates folders and falls back from update to create", async () => {
    const { fetch, seen } = fakeFetch({
      "POST /api/v1/auth/universal-auth/login": { body: { accessToken: "access-placeholder" } },
      "GET /api/v1/projects": {
        body: { projects: [{ id: "p1", slug: "pay-prod-x1y2", name: "pay-prod" }] },
      },
      "POST /api/v1/folders": { status: 400, body: { message: "exists" } },
      "PATCH /api/v3/secrets/raw/": { status: 404, body: { message: "missing" } },
      "POST /api/v3/secrets/raw/": { body: { secret: {} } },
    });
    const vault = new InfisicalVaultWriterDriver();
    vault.env = env;
    vault.fetch = fetch;
    await vault.write(
      "pay-prod/production:/runtime/data/main-db/app",
      "MAIN_DB_APP_PASSWORD",
      "value-placeholder",
    );
    expect(
      seen
        .filter((request) => request.url.endsWith("/api/v1/folders"))
        .map((request) => (request.body as { name: string }).name),
    ).toEqual(["runtime", "data", "main-db", "app"]);
    const created = seen.find(
      (request) => request.method === "POST" && request.url.includes("/secrets/raw/"),
    );
    expect(created?.body).toMatchObject({
      workspaceId: "p1",
      environment: "production",
      secretPath: "/runtime/data/main-db/app",
    });
  });

  it("refuses a project the identity cannot see, naming the visible ones", async () => {
    const { fetch } = fakeFetch({
      "POST /api/v1/auth/universal-auth/login": { body: { accessToken: "access-placeholder" } },
      "GET /api/v1/projects": {
        body: { projects: [{ id: "p2", slug: "ci-infra", name: "ci-infra" }] },
      },
    });
    const vault = new InfisicalVaultWriterDriver();
    vault.env = env;
    vault.fetch = fetch;
    await expect(
      vault.write("figentra-data/prod:/clusters/eu-main", "PG_ADMIN_PASSWORD", "x"),
    ).rejects.toThrow(/project figentra-data is not visible.*ci-infra \(slug ci-infra\)/);
  });

  it("refuses a vault URL that is not https before sending anything (STA-3977 F9)", async () => {
    const { fetch, seen } = fakeFetch({});
    const vault = new InfisicalVaultWriterDriver();
    vault.env = { ...env, INFISICAL_API_URL: "http://vault.example.com" };
    vault.fetch = fetch;
    await expect(
      vault.write("pay-prod/production:/runtime/data/main-db/app", "MAIN_DB_APP_PASSWORD", "x"),
    ).rejects.toThrow(/INFISICAL_API_URL must be an https:\/\/ URL/);
    expect(seen).toEqual([]);
  });
});

describe("PigstyDatabaseClusterDriver", () => {
  const members = {
    members: [
      { name: "data-fsn1-1", role: "leader", state: "running", pending_restart: false },
      { name: "data-hel1-1", role: "replica", state: "streaming", lag: 4096 },
    ],
  };

  it("reads members and dynamic settings, and patches settings with the Patroni password", async () => {
    const { fetch, seen } = fakeFetch({
      "GET /cluster": { body: members },
      "GET /config": {
        body: { postgresql: { parameters: { max_connections: 400 } }, failsafe_mode: true },
      },
      "PATCH /config": { body: {} },
    });
    const driver = new PigstyDatabaseClusterDriver();
    driver.fetch = fetch;
    driver.env = { DATA_EU_MAIN_PATRONI_PASSWORD: "patroni-placeholder" };
    const state = await driver.inspect(euMain());
    expect(state).toMatchObject({
      leader: "data-fsn1-1",
      settings: { max_connections: "400" },
      failsafe: true,
    });
    const outcome = await driver.applySettings(euMain(), [
      { name: "work_mem", to: "32MB", context: "reload" },
    ]);
    expect(outcome).toEqual({ applied: ["work_mem"], pendingRestart: [] });
    const patch = seen.find((request) => request.method === "PATCH");
    expect(patch?.url).toBe("http://10.20.0.11:8008/config");
    expect(patch?.body).toEqual({ postgresql: { parameters: { work_mem: "32MB" } } });
    expect(patch?.authorization).toBe(
      `Basic ${Buffer.from("postgres:patroni-placeholder").toString("base64")}`,
    );
  });

  it("refuses a switchover to a replica beyond the RPO", async () => {
    const { fetch } = fakeFetch({
      "GET /cluster": {
        body: { members: [members.members[0], { ...members.members[1], lag: 50_000_000 }] },
      },
    });
    const driver = new PigstyDatabaseClusterDriver();
    driver.fetch = fetch;
    driver.env = { DATA_EU_MAIN_PATRONI_PASSWORD: "patroni-placeholder" };
    await expect(
      driver.switchover(euMain(), { cluster: "eu-main", name: "data-hel1-1" }),
    ).rejects.toThrow(/more than the RPO/);
  });

  it("reports down instead of throwing when no node answers", async () => {
    const { fetch } = fakeFetch({ "GET /cluster": { status: 503, body: {} } });
    const driver = new PigstyDatabaseClusterDriver();
    driver.fetch = fetch;
    const health = await driver.health(euMain());
    expect(health.status).toBe("down");
    expect(health.checks[0]?.name).toBe("patroni");
  });
});

/** A playbook runner that fails the way `runProgram` does, with a vault value in the playbook's stderr. */
const failingPlaybook: CommandRunner = async () => {
  throw new Error("bin/pgsql-db failed: fatal: pg_admin_password=leaked-value", {
    cause: { code: 2, stderr: "fatal: pg_admin_password=leaked-value" },
  });
};

describe("PigstyDatabaseProvisionerDriver", () => {
  it("runs Pigsty's playbooks only for missing objects", async () => {
    const calls: string[] = [];
    const runner: CommandRunner = async (command, args) => {
      calls.push(`${command} ${args.join(" ")}`);
      return "";
    };
    const provisioner = Object.assign(new PigstyDatabaseProvisionerDriver(), {
      sql: new MemoryDatabaseProvisionerDriver(),
      runner,
    });
    const vault = { write: async () => undefined } as unknown as VaultWriter;
    const ports = { provisioner, vault, hyperdrive: new MemoryHyperdriveConfigsDriver() };
    const declared = payDeclaration("staging", { cluster: { settings: { overrides: {} } } });
    await applyData(declared, await readDataLive(declared, ports), ports);
    // The owner exists before Pigsty's database playbook creates the database OWNER it.
    expect(calls.indexOf("bin/pgsql-user eu-main pay_staging_owner")).toBeGreaterThanOrEqual(0);
    expect(calls.indexOf("bin/pgsql-user eu-main pay_staging_owner")).toBeLessThan(
      calls.indexOf("bin/pgsql-db eu-main pay_staging"),
    );
    expect(calls).toContain("bin/pgsql-user eu-main pay_staging_app_a");
    const before = calls.length;
    await applyData(declared, await readDataLive(declared, ports), ports);
    expect(calls.length).toBe(before);
  });

  it("reports a failed playbook without its output", async () => {
    const provisioner = Object.assign(new PigstyDatabaseProvisionerDriver(), {
      sql: new MemoryDatabaseProvisionerDriver(),
      runner: failingPlaybook,
    });
    const vault = { write: async () => undefined } as unknown as VaultWriter;
    const ports = { provisioner, vault, hyperdrive: new MemoryHyperdriveConfigsDriver() };
    const declared = payDeclaration("staging", { cluster: { settings: { overrides: {} } } });
    const failure = await applyData(declared, await readDataLive(declared, ports), ports).catch(
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    );
    expect(failure).toMatch(/bin\/pgsql-user eu-main pay_staging_owner failed \(exit 2\)/);
    expect(String(failure)).not.toContain("leaked-value");
  });
});

describe("PgbackrestDatabaseBackupsDriver", () => {
  it("reads the repository's info into the backup status", async () => {
    const info = [
      {
        name: "eu-main",
        status: { code: 0 },
        archive: [{ min: "000000010000000000000001", max: "000000010000000000000009" }],
        backup: [
          { type: "full", timestamp: { start: 1_765_000_000, stop: 1_765_000_600 } },
          { type: "diff", timestamp: { start: 1_765_086_400, stop: 1_765_086_500 } },
        ],
      },
    ];
    const runner: CommandRunner = async (command) =>
      command === "cat" ? "2026-12-07T04:00:00.000Z\n" : JSON.stringify(info);
    const status = await Object.assign(new PgbackrestDatabaseBackupsDriver(), { runner }).status(
      euMain(),
    );
    expect(status).toEqual({
      lastFull: new Date(1_765_000_600_000).toISOString(),
      lastDiff: new Date(1_765_086_500_000).toISOString(),
      archiveOk: true,
      oldestRestorePoint: new Date(1_765_000_000_000).toISOString(),
      newestRestorePoint: new Date(1_765_086_500_000).toISOString(),
      lastDrill: "2026-12-07T04:00:00.000Z",
    });
  });
});
