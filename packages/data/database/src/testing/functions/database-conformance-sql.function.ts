/**
 * Stackra file contract:
 * Purpose: `databaseConformanceSql(role)`, the setup a driver's test runs once, as the database owner over a direct
 *          connection, before `runDatabaseConformance`: the NOBYPASSRLS role the cases act as (granted to the owner so
 *          its transactions may `set local role` to it), the suite's schema and table with row-level security forced
 *          on, the policy that admits only the transaction's `app.scope_id`, and the role's grants.
 * Boundary: pure; returns SQL and runs nothing. Idempotent: every statement can run again on a database that already
 *           has the table. The role name is checked against a plain identifier pattern, so the text is never a place to
 *           inject SQL. An unset `app.scope_id` and the empty value both match no row (fail closed).
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan);
 *                     `.agents/rules/tenancy.md` (RLS fail closed).
 */
import { DATABASE_CONFORMANCE_TABLE } from "#testing/constants/database-conformance-table.constant";

/** A role name the setup accepts: a plain lower-case identifier. */
const ROLE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;

/**
 * The setup statements for the suite's table and `role`.
 *
 * @throws TypeError when `role` is not a plain lower-case identifier.
 * @example
 * await owner.em().execute(databaseConformanceSql("stackra_conformance_app"));
 */
export function databaseConformanceSql(role: string): string {
  if (!ROLE_NAME.test(role)) throw new TypeError(`"${role}" is not a plain lower-case role name`);
  const { schema, table } = DATABASE_CONFORMANCE_TABLE;
  const scoped = "scope_id = nullif(current_setting('app.scope_id', true), '')";
  return [
    `do $$ begin if not exists (select 1 from pg_roles where rolname = '${role}') then create role ${role} nologin nobypassrls; end if; end $$`,
    `grant ${role} to current_user`,
    `create schema if not exists ${schema}`,
    `create table if not exists ${table} (id text primary key, scope_id text not null, label text not null)`,
    `alter table ${table} enable row level security`,
    `alter table ${table} force row level security`,
    `drop policy if exists items_scope on ${table}`,
    `create policy items_scope on ${table} using (${scoped}) with check (${scoped})`,
    `grant usage on schema ${schema} to ${role}`,
    `grant select, insert, update, delete on ${table} to ${role}`,
  ]
    .map((statement) => `${statement};`)
    .join("\n");
}
