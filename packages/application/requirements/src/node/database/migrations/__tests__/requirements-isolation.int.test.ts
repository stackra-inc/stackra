/**
 * Stackra file contract:
 * Purpose: the isolation test of the Requirements Center's tables on real Postgres: every table is owned, forced and
 *          isolated by its one tenant policy (`assertRowSecurity`), and, acting as a NOBYPASSRLS role with
 *          `app.tenant_id` set, scope B reads, updates and deletes none of scope A's progress and reads none of its
 *          audit entries, an unset tenant reads none of either, and the staff queue's platform rows are read by a platform session only.
 * Boundary: integration tier (`.int`): Docker through `usePostgres`, or the Testbed's Postgres. The superuser seeds and
 *           checks; every read under test runs as `requirements_reader` (`set local role`) inside a transaction with
 *           `app.tenant_id` set, the way `TenantIsolationService.withTenant` sets it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0182 (integration tier); ADR 0239; ADR 0347; `.agents/rules/tenancy.md` (points 7
 *                     and 8); STA-3735 ("tenant isolation (scope B can't read scope A)").
 */
import { compileMigration, type MigrationClass } from "@stackra/database";
import { assertRowSecurity, usePostgres } from "@stackra/database/testing";
import { BelongsToTenantMacro } from "@stackra/tenancy/node";
import { tenantIsolationOptions } from "@stackra/tenancy/testing";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { CreateRequirementsTablesMigration } from "#node/database/migrations/0001-create-requirements-tables.migration";
import { AppendOnlyRequirementAuditEntriesMigration } from "#node/database/migrations/0002-append-only-requirement-audit-entries.migration";

/** The migrations in their order. */
const MIGRATIONS: readonly MigrationClass[] = [
  CreateRequirementsTablesMigration,
  AppendOnlyRequirementAuditEntriesMigration,
];

/** Two member scopes. */
const ACME = "scp_01jab3k4m5n6p7q8r9s0t1v2a1";
const GLOBEX = "scp_01jab3k4m5n6p7q8r9s0t1v2b1";

const postgres = usePostgres({
  entities: [],
  migrations: MIGRATIONS.map((migration, index) =>
    compileMigration(migration, {
      schema: "requirements",
      createsSchema: index === 0,
      macros: [BelongsToTenantMacro],
    }),
  ),
});

/** Runs `sql` as the superuser, past row security: a seed or a check. */
const superuser = (sql: string, params: readonly unknown[] = []) =>
  postgres.database.em().execute(sql, [...params]) as Promise<Record<string, unknown>[]>;

/** Runs `sql` as the unprivileged reader with `app.tenant_id` set to `scope` ('' for none). */
function asReader(
  scope: string,
  sql: string,
  params: readonly unknown[] = [],
): Promise<Record<string, unknown>[]> {
  const { database } = postgres;
  return database.transaction(async () => {
    const em = database.em();
    await em.execute("select set_config('app.tenant_id', ?, true)", [scope]);
    await em.execute("set local role requirements_reader");
    return (await em.execute(sql, [...params])) as Record<string, unknown>[];
  });
}

describe("the requirements tables on Postgres", () => {
  beforeAll(async () => {
    for (const statement of [
      "create role requirements_reader nologin nobypassrls",
      "grant usage on schema requirements to requirements_reader",
      "grant select, insert, update, delete on all tables in schema requirements to requirements_reader",
      `insert into requirements.requirement_states
         (id, tenant_id, created_at, updated_at, version, requirement_id, status, status_since, activity_at, answer, catalogue_version)
       values ('rqs_acme', '${ACME}', now(), now(), 1, 'duns_number', 'done', now(), now(), '123456789', 'v'),
              ('rqs_globex', '${GLOBEX}', now(), now(), 1, 'duns_number', 'in_progress', now(), now(), null, 'v')`,
      `insert into requirements.requirement_audit_entries
         (id, tenant_id, requirement_id, kind, actor_id, at, catalogue_version, detail)
       values ('rqa_acme', '${ACME}', 'duns_number', 'attested', 'usr_1', now(), 'v', '123456789')`,
      `insert into requirements.requirement_cases
         (id, tenant_id, created_at, updated_at, scope_id, requirement_id, status, reason, since)
       values ('rqc_acme', null, now(), now(), '${ACME}', 'duns_number', 'in_progress', 'support_requested', now())`,
    ])
      await superuser(statement);
  }, 120_000);

  it("isolates every requirements table by its one tenant policy", async () => {
    const warnings = await assertRowSecurity(postgres.database, {
      ...tenantIsolationOptions(),
      strict: true,
    });
    expect(warnings).toEqual([]);
  });

  it("shows each scope only its own progress, and an unset tenant none", async () => {
    const select = "select id from requirements.requirement_states order by id";
    expect(await asReader(ACME, select)).toEqual([{ id: "rqs_acme" }]);
    expect(await asReader(GLOBEX, select)).toEqual([{ id: "rqs_globex" }]);
    expect(await asReader("", select)).toEqual([]);
  });

  it("keeps scope B from changing or deleting scope A's progress", async () => {
    await asReader(
      GLOBEX,
      "update requirements.requirement_states set status = 'not_started' where id = 'rqs_acme'",
    );
    await asReader(GLOBEX, "delete from requirements.requirement_states where id = 'rqs_acme'");
    expect(
      await superuser("select status from requirements.requirement_states where id = 'rqs_acme'"),
    ).toEqual([{ status: "done" }]);
  });

  it("keeps the audit trail to its scope", async () => {
    const select = "select detail from requirements.requirement_audit_entries";
    expect(await asReader(ACME, select)).toEqual([{ detail: "123456789" }]);
    expect(await asReader(GLOBEX, select)).toEqual([]);
    expect(await asReader("", select)).toEqual([]);
  });

  it("shows the staff queue's platform rows to a platform session only", async () => {
    const select = "select scope_id from requirements.requirement_cases";
    expect(await asReader("", select)).toEqual([{ scope_id: ACME }]);
    expect(await asReader(ACME, select)).toEqual([]);
    expect(await asReader(GLOBEX, select)).toEqual([]);
  });
});
