/**
 * Stackra file contract:
 * Purpose: the integration test of the Compose target's database roles and the build folder's migrator on a real
 *          Postgres (STA-3273, round 6: the review's missing privilege test). One Testcontainers Postgres, pinned as
 *          the Compose target pins it:
 *          1. the roles SQL (`databaseRolesSqlOf`) runs as the superuser through psql inside the container, the two
 *             passwords only in psql's environment, as the `roles` one-off runs it;
 *          2. the migrator (`BUILD_MIGRATOR_SOURCE`) runs as the migration role over the queue package's migrations,
 *             each file the Encore copy gen writes (`emitMigrations`, then `encoreMigrationSql`), as the `migrate`
 *             one-off runs it, so a package migration with `t.systemAccess` and `systemFunction`s is applied by a role
 *             with no `CREATEROLE` and no `ADMIN`;
 *          then it asserts each role's effective rights:
 *          - the app role cannot run DDL, cannot write the migration bookkeeping, cannot act as the system-access
 *            role, and cannot read another tenant's row (row-level security holds; it is NOBYPASSRLS and owns
 *            nothing), while it can call the system functions the migrator mirrored;
 *          - the migration role cannot create a role or a login, cannot give the system-access role to anyone, and
 *            cannot alter that role or itself, and holds the system-access role with `SET` only (no `ADMIN`);
 *          - the roles SQL runs again cleanly, and refuses a role minted by hand that holds the system-access role;
 *          - the migrator applies nothing twice, moves a bare queued job into its member's namespace, and refuses a
 *            file at or below the applied version that never ran;
 *          - with no bare job it takes no table lock, even while the app holds the queue table; it adopts a database
 *            another runner migrated to a version this build knows, and refuses one it does not (round 7).
 * Boundary: integration tier (`.int`), run by `test:int`; needs Docker. Throwaway test passwords only; the container is
 *           removed after the file. The migrator script is the source under test with one line changed: its `pg`
 *           import points at the `pg` the workspace resolves (the build folder installs its own beside it).
 * Runtime: node (vitest)
 * Governing contract: ADR 0182 (integration tier); ADR 0159 (migrations run as their own role); the 2026-12-04 loop 1
 *                     plan, step 10 and item A3; STA-3273 (review R3b-M1 and its missing test).
 */
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

import { compileMigration } from "@stackra/database";
import { BUILD_MIGRATOR_SOURCE, emitMigrations, encoreMigrationSql } from "@stackra/gen";
import type { MigrationUnit } from "@stackra/gen";
import {
  AddJobFairnessMigration,
  AddNamespacedReservationMigration,
  ContractQueueTenancyMigration,
  CreateJobsMigration,
} from "@stackra/queue/node";
import { afterAll, beforeAll, describe, expect, it } from "@stackra/testing";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { COMPOSE_IMAGES } from "#core/constants/compose-images.constant";
import { databaseRolesSqlOf } from "#core/functions/database-roles-sql-of.function";

/** How long pulling and starting the container may take. */
const BOOT_TIMEOUT_MS = 180_000;

/** The engine database the test migrates. */
const DATABASE = "shop_db";

/** The member that owns it, whose namespace a bare queued job moves into. */
const MEMBER = "shop";

/** Throwaway passwords, for this container only. */
const PASSWORDS = {
  admin: "int-admin-not-a-secret",
  app: "int-app-not-a-secret",
  migrator: "int-migrator-not-a-secret",
} as const;

/** The queue package's migrations, in apply order. */
const QUEUE_MIGRATIONS = [
  CreateJobsMigration,
  AddJobFairnessMigration,
  ContractQueueTenancyMigration,
  AddNamespacedReservationMigration,
] as const;

/** Runs a program and answers its exit code and output, never throwing on a non-zero exit. */
const run = promisify(execFile);

/** The `pg` the workspace resolves (through @stackra/database's ORM driver), as a file URL. */
function pgUrl(): string {
  const database = realpathSync(
    fileURLToPath(new URL("../../../node_modules/@stackra/database", import.meta.url)),
  );
  const driver = realpathSync(join(database, "node_modules/@mikro-orm/postgresql/package.json"));
  return pathToFileURL(createRequire(driver).resolve("pg")).href;
}

/** A pg client class, loaded from the workspace. */
type PgClient = {
  readonly connect: () => Promise<void>;
  readonly query: (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  readonly end: () => Promise<void>;
};

describe("the Compose roles and the migrator on Postgres (R3b-M1)", () => {
  const state: {
    container?: StartedPostgreSqlContainer;
    folder?: string;
    Client?: new (options: object) => PgClient;
  } = {};

  /** The container, once started. */
  const container = (): StartedPostgreSqlContainer => {
    if (state.container === undefined) throw new Error("the container is not started");
    return state.container;
  };

  /** Runs the roles SQL as the superuser inside the container, as the `roles` one-off does. */
  const roles = async (): Promise<{ exitCode: number; output: string }> => {
    await container().copyContentToContainer([
      { content: databaseRolesSqlOf([DATABASE]), target: "/tmp/roles.sql" },
    ]);
    return container().exec(
      ["psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres", "-f", "/tmp/roles.sql"],
      {
        env: {
          [COMPOSE_DEPLOY.databaseSecrets.app]: PASSWORDS.app,
          [COMPOSE_DEPLOY.databaseSecrets.migrator]: PASSWORDS.migrator,
        },
      },
    );
  };

  /** Runs the migrator as the migration role, as the `migrate` one-off does. */
  const migrate = async (): Promise<{ code: number; output: string }> => {
    const folder = state.folder ?? "";
    try {
      const { stdout, stderr } = await run(
        process.execPath,
        [join(folder, "stackra-migrate.mjs")],
        {
          env: {
            PATH: process.env["PATH"] ?? "",
            PGHOST: container().getHost(),
            PGPORT: String(container().getPort()),
            PGUSER: COMPOSE_DEPLOY.migratorRole,
            PGPASSWORD: PASSWORDS.migrator,
            STACKRA_DB_APP_ROLE: COMPOSE_DEPLOY.appRole,
          },
        },
      );
      return { code: 0, output: stdout + stderr };
    } catch (error) {
      const failed = error as { code?: number; stdout?: string; stderr?: string };
      return { code: failed.code ?? 1, output: (failed.stdout ?? "") + (failed.stderr ?? "") };
    }
  };

  /** Connects to the test database as `user`, runs `work`, and disconnects. */
  const asRole = async <T>(
    user: "postgres" | "stackra_app" | "stackra_migrator",
    work: (client: PgClient) => Promise<T>,
  ): Promise<T> => {
    const Client = state.Client;
    if (Client === undefined) throw new Error("pg is not loaded");
    const password =
      user === "postgres"
        ? PASSWORDS.admin
        : user === "stackra_app"
          ? PASSWORDS.app
          : PASSWORDS.migrator;
    const client = new Client({
      host: container().getHost(),
      port: container().getPort(),
      user,
      password,
      database: DATABASE,
    });
    await client.connect();
    try {
      return await work(client);
    } finally {
      await client.end();
    }
  };

  /** Whether `sql` is refused for `user`. */
  const refused = (user: "stackra_app" | "stackra_migrator", sql: string): Promise<boolean> =>
    asRole(user, (client) =>
      client.query(sql).then(
        () => false,
        () => true,
      ),
    );

  beforeAll(async () => {
    state.Client = (
      (await import(pgUrl())) as { default: { Client: new (options: object) => PgClient } }
    ).default.Client;
    state.container = await new PostgreSqlContainer(COMPOSE_IMAGES.postgres)
      .withUsername("postgres")
      .withPassword(PASSWORDS.admin)
      .withDatabase("postgres")
      .start();
    // The build folder: the facts, the queue migrations as the Encore copy gen writes, and the migrator.
    const folder = mkdtempSync(join(tmpdir(), "stackra-roles-int-"));
    state.folder = folder;
    const units: MigrationUnit[] = QUEUE_MIGRATIONS.map((migration, index) => ({
      id: `queue.${String(index + 1).padStart(4, "0")}_${migration.name}`,
      owner: "package",
      file: `@stackra/queue/src/node/database/migrations/${migration.name}.ts`,
      after: [],
      steps: compileMigration(migration, { schema: "queue", createsSchema: index === 0 }).steps,
    }));
    mkdirSync(join(folder, "migrations"));
    for (const file of emitMigrations(units))
      if (file.path.endsWith(".up.sql"))
        writeFileSync(
          join(folder, "migrations", file.path.slice(file.path.lastIndexOf("/") + 1)),
          encoreMigrationSql(file.content),
        );
    writeFileSync(
      join(folder, "stackra-build.json"),
      JSON.stringify({
        databases: [{ name: DATABASE, service: MEMBER, migrations: "migrations" }],
      }),
    );
    writeFileSync(
      join(folder, "stackra-migrate.mjs"),
      BUILD_MIGRATOR_SOURCE.replace(
        'import pg from "pg";',
        `import pg from ${JSON.stringify(pgUrl())};`,
      ),
    );
  }, BOOT_TIMEOUT_MS);

  afterAll(async () => {
    if (state.folder !== undefined) rmSync(state.folder, { recursive: true, force: true });
    await state.container?.stop();
  });

  it("makes the roles and the database, then migrates as a role with no CREATEROLE and no ADMIN", async () => {
    const made = await roles();
    expect(made.exitCode, made.output).toBe(0);
    const migrated = await migrate();
    expect(migrated.code, migrated.output).toBe(0);
    expect(migrated.output).toContain(`[migrate] ${DATABASE}: applied`);
    const [migrator] = await asRole("postgres", (client) =>
      client
        .query(
          "select r.rolcreaterole, r.rolcreatedb, r.rolbypassrls, m.admin_option, m.inherit_option, m.set_option " +
            "from pg_roles r join pg_auth_members m on m.member = r.oid " +
            "join pg_roles s on s.oid = m.roleid and s.rolname = $1 where r.rolname = $2",
          [COMPOSE_DEPLOY.systemAccessRole, COMPOSE_DEPLOY.migratorRole],
        )
        .then((result) => result.rows),
    );
    expect(migrator).toEqual({
      rolcreaterole: false,
      rolcreatedb: false,
      rolbypassrls: false,
      admin_option: false,
      inherit_option: false,
      set_option: true,
    });
  });

  it("keeps the app role to rows: no DDL, no bookkeeping writes, no system role, no other tenant's row", async () => {
    await asRole("postgres", (client) =>
      client.query(
        "insert into queue.jobs (id, queue, job_key, input, status, attempts, run_at, lease, tenant_id) " +
          "values ('job_tenant_a', 'shop:default', 'touch.run', '{}'::jsonb, 'waiting', 0, now(), 'PT1M', 'ten_a')",
      ),
    );
    expect(await refused("stackra_app", "create table public.sneaky (a int)")).toBe(true);
    expect(await refused("stackra_app", "create table queue.sneaky (a int)")).toBe(true);
    expect(await refused("stackra_app", "alter table queue.jobs add column sneaky int")).toBe(true);
    expect(
      await refused("stackra_app", "insert into schema_migrations values (999999, false)"),
    ).toBe(true);
    expect(await refused("stackra_app", "delete from schema_migrations_history")).toBe(true);
    expect(await refused("stackra_app", "update schema_migrations set dirty = true")).toBe(true);
    expect(await refused("stackra_app", `set role ${COMPOSE_DEPLOY.systemAccessRole}`)).toBe(true);
    // it reads the bookkeeping, and calls the system functions the migrator mirrored to it
    expect(await refused("stackra_app", "select version from schema_migrations")).toBe(false);
    expect(
      await refused("stackra_app", "select * from queue.claim_dead_jobs_in(null, 'shop:', 1)"),
    ).toBe(false);
    // row-level security holds: another tenant's row is not visible, with no tenant or with another one
    const seen = await asRole("stackra_app", async (client) => {
      const none = await client.query(
        "select count(*)::int as n from queue.jobs where id = 'job_tenant_a'",
      );
      // another tenant, for one transaction only
      await client.query("begin");
      await client.query("select set_config('app.tenant_id', 'ten_b', true)");
      const other = await client.query(
        "select count(*)::int as n from queue.jobs where id = 'job_tenant_a'",
      );
      await client.query("commit");
      const bypass = await client.query(
        "select rolbypassrls from pg_roles where rolname = current_user",
      );
      return [none.rows[0]?.["n"], other.rows[0]?.["n"], bypass.rows[0]?.["rolbypassrls"]];
    });
    expect(seen).toEqual([0, 0, false]);
  });

  it("never lets the migration role make a role or a login, or hand the system role to anyone", async () => {
    expect(await refused("stackra_migrator", "create role sneaky")).toBe(true);
    expect(await refused("stackra_migrator", "create role sneaky login password 'x'")).toBe(true);
    expect(
      await refused(
        "stackra_migrator",
        `alter role ${COMPOSE_DEPLOY.systemAccessRole} login password 'x'`,
      ),
    ).toBe(true);
    expect(
      await refused(
        "stackra_migrator",
        `grant ${COMPOSE_DEPLOY.systemAccessRole} to ${COMPOSE_DEPLOY.appRole}`,
      ),
    ).toBe(true);
    expect(
      await refused("stackra_migrator", `alter role ${COMPOSE_DEPLOY.migratorRole} createrole`),
    ).toBe(true);
  });

  it("runs the roles SQL again cleanly, and refuses a login minted by hand that holds the system role", async () => {
    const again = await roles();
    expect(again.exitCode, again.output).toBe(0);
    await asRole("postgres", (client) =>
      client.query(
        `create role int_backdoor login password 'x'; grant ${COMPOSE_DEPLOY.systemAccessRole} to int_backdoor`,
      ),
    );
    const caught = await roles();
    expect(caught.exitCode).not.toBe(0);
    expect(caught.output).toContain(
      `unexpected holders of ${COMPOSE_DEPLOY.systemAccessRole}: int_backdoor`,
    );
    await asRole("postgres", (client) => client.query("drop role int_backdoor"));
  });

  it("applies nothing twice, moves a bare queued job into its member's namespace, and refuses an unrun older file", async () => {
    await asRole("postgres", (client) =>
      client.query(
        "insert into queue.jobs (id, queue, job_key, input, status, attempts, run_at, lease, unique_key) " +
          "values ('job_bare', 'default', 'touch.run', '{}'::jsonb, 'waiting', 0, now(), 'PT1M', 'touch:1')",
      ),
    );
    const again = await migrate();
    expect(again.code, again.output).toBe(0);
    expect(again.output).toContain(`${DATABASE}: 0 applied`);
    expect(again.output).toContain(`moved 1 queued jobs to ${MEMBER}:`);
    const [moved] = await asRole("postgres", (client) =>
      client
        .query("select queue, unique_key from queue.jobs where id = 'job_bare'")
        .then((result) => result.rows),
    );
    expect(moved).toEqual({ queue: `${MEMBER}:default`, unique_key: `${MEMBER}:touch:1` });
    // row-level security is forced again after the move
    const [forced] = await asRole("postgres", (client) =>
      client
        .query(
          "select relforcerowsecurity as forced from pg_class where oid = 'queue.jobs'::regclass",
        )
        .then((result) => result.rows),
    );
    expect(forced).toEqual({ forced: true });
    // a file numbered at or below the applied version that never ran is refused, never recorded
    const late = join(state.folder ?? "", "migrations", "0000_late_file.up.sql");
    writeFileSync(late, "select 1;\n");
    const refusedRun = await migrate();
    rmSync(late);
    expect(refusedRun.code).not.toBe(0);
    expect(refusedRun.output).toContain("0000_late_file is at or below the applied version");
    const recorded = await asRole("postgres", (client) =>
      client
        .query("select count(*)::int as n from schema_migrations_history where version = 0")
        .then((result) => result.rows[0]?.["n"]),
    );
    expect(recorded).toBe(0);
  });
  it("takes no table lock on a migrate with no bare job, even while the app holds the queue table (round 7)", async () => {
    const Client = state.Client;
    if (Client === undefined) throw new Error("pg is not loaded");
    // a running app reading the queue: an ACCESS SHARE lock an ALTER TABLE would wait behind
    const reader = new Client({
      host: container().getHost(),
      port: container().getPort(),
      user: "postgres",
      password: PASSWORDS.admin,
      database: DATABASE,
    });
    await reader.connect();
    try {
      await reader.query("begin");
      await reader.query("lock table queue.jobs in access share mode");
      const started = Date.now();
      const quiet = await migrate();
      expect(quiet.code, quiet.output).toBe(0);
      expect(quiet.output).not.toContain("moved");
      expect(Date.now() - started).toBeLessThan(30_000);
      await reader.query("commit");
    } finally {
      await reader.end();
    }
  }, 60_000);

  it("adopts a database another runner migrated to a version it knows, and refuses one it does not (round 7)", async () => {
    const [state0] = await asRole("postgres", (client) =>
      client
        .query(
          "select (select version from schema_migrations) as version, (select count(*)::int from schema_migrations_history) as n",
        )
        .then((result) => result.rows),
    );
    const version = Number(state0?.["version"]);
    // the engine's own runner keeps no history: the applied version is one of this build's files
    await asRole("postgres", (client) => client.query("delete from schema_migrations_history"));
    const adopted = await migrate();
    expect(adopted.code, adopted.output).toBe(0);
    expect(adopted.output).toContain(
      `${DATABASE}: adopted ${String(state0?.["n"])} files another runner applied`,
    );
    // a version this build does not know is refused with the remedy, and nothing is recorded
    await asRole("postgres", (client) =>
      client.query(
        "delete from schema_migrations_history; update schema_migrations set version = 999999",
      ),
    );
    const unknown = await migrate();
    expect(unknown.code).not.toBe(0);
    expect(unknown.output).toContain(
      "migrated this database to version 999999, which this build does not know",
    );
    expect(unknown.output).toContain("STACKRA_MIGRATE_ADOPT=1");
    // put it back, and the next run adopts it again
    await asRole("postgres", (client) =>
      client.query(`update schema_migrations set version = ${String(version)}`),
    );
    const again = await migrate();
    expect(again.code, again.output).toBe(0);
    expect(again.output).toContain("adopted");
  });
});
