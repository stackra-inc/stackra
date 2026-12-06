/**
 * Stackra file contract:
 * Purpose: `createServiceRole(schema)` makes the guides' service role once and grants it one schema's tables, so a
 *          test on PGlite (whose session user is a superuser, which row-level security never restricts) can be held to
 *          the tenant policy as a deployed service is.
 * Boundary: test support only, under `scripts/guides`; runs on the connected database. No name enters SQL text by
 *           interpolation: the role is looked up with a bind parameter, and each statement is built by Postgres itself
 *           (`format` with `%I`, its own identifier quoting) from names sent as bind parameters. `quoteIdentifier`,
 *           which `@stackra/database` keeps internal, is not importable from an app.
 * Runtime: node (vitest)
 * Governing contract: ADR 0239; ADR 0347 (decision 5: prove a policy as a role without BYPASSRLS); ADR 0160
 *                     (parameterised raw SQL); STA-2843.
 */
import { Database } from "@stackra/database";

import { SERVICE_ROLE } from "./service-role";

/** The entity manager the connected database hands out. */
type Em = ReturnType<Database["em"]>;

/**
 * The statement `template` with `%1$I` and `%2$I` replaced by `first` and `second`, each quoted as an identifier by
 * Postgres. The template and both names travel as bind parameters, so none of them is ever SQL text of ours.
 *
 * @example
 * await formatStatement(em, "grant usage on schema %1$I to %2$I", "support", "guide_service");
 */
async function formatStatement(
  em: Em,
  template: string,
  first: string,
  second: string,
): Promise<string> {
  // raw-sql: Postgres' own `format('%I')` quotes the names; every input is a bind parameter, not SQL text
  const [row] = (await em.execute("select format(?::text, ?::text, ?::text) as statement", [
    template,
    first,
    second,
  ])) as { statement: string }[];
  return row?.statement ?? "";
}

/**
 * Creates the service role once and grants it `schema`'s tables.
 *
 * @example
 * await createServiceRole("support");
 */
export async function createServiceRole(schema: string): Promise<void> {
  const em = Database.current().em();
  // raw-sql: test setup of a role, as assertRowSecurity creates its own; the name is a bind parameter
  const existing = (await em.execute("select 1 as found from pg_roles where rolname = ?", [
    SERVICE_ROLE,
  ])) as unknown[];
  if (existing.length === 0)
    await em.execute(
      await formatStatement(em, "create role %1$I nologin nobypassrls", SERVICE_ROLE, SERVICE_ROLE),
    );
  // the role may reach the schema, as a service's database user may
  await em.execute(
    await formatStatement(em, "grant usage on schema %1$I to %2$I", schema, SERVICE_ROLE),
  );
  // and read and write its tables, which it does not own
  await em.execute(
    await formatStatement(
      em,
      "grant select, insert, update, delete on all tables in schema %1$I to %2$I",
      schema,
      SERVICE_ROLE,
    ),
  );
}
