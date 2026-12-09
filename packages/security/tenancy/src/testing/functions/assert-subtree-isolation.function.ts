/**
 * Stackra file contract:
 * Purpose: `assertSubtreeIsolation(database, tables)`, the subtree half of a service's generated isolation test
 *          (STA-3980): every table of a `BelongsToScope` model forces row-level security and carries the restrictive
 *          policy `pol_<table>_scope_path` over `app.scope_paths` that `t.belongsToScope()` writes, so a call acting at
 *          a branch reads and writes only that branch's subtree, in the database. It throws one error naming every gap.
 * Boundary: a catalogue probe over `pg_class` and `pg_policy`, read through the `Database` port as the container's
 *           user; it writes nothing. It checks the shape the macro generates (restrictive, on the session's granted
 *           paths), not a hand-written policy, which ADR 0347 refuses anyway. A service's own `<subject>-isolation`
 *           tests prove its queries on top.
 * Runtime: node
 * Governing contract: ADR 0239 (amendment of 2026-12-09, STA-3980: subtree isolation, and its probe in the generated
 *                     test); ADR 0347 (decisions 2, 3 and 5); the security-tenancy-isolation-test skill.
 */
import type { Database } from "@stackra/database";

import { SCOPE_PATHS_SETTING } from "#node/constants/scope-paths-setting.constant";

/** One table's catalogue row: whether it exists and forces row security, and its subtree policy if any. */
interface PolicyRow {
  readonly forced: boolean | null;
  readonly permissive: boolean | null;
  readonly qual: string | null;
}

/**
 * Resolves when every table in `tables` (`schema.table`) is narrowed to the session's subtree.
 *
 * @throws Error naming each table that is missing, does not force row-level security, or lacks the restrictive
 *         `pol_<table>_scope_path` policy over `app.scope_paths`.
 * @example
 * await assertSubtreeIsolation(postgres.database, ["rota.shifts"]);
 */
export async function assertSubtreeIsolation(
  database: Database,
  tables: readonly string[],
): Promise<void> {
  const gaps: string[] = [];
  for (const qualified of tables) {
    const [schema, table] = qualified.includes(".")
      ? (qualified.split(".", 2) as [string, string])
      : ["public", qualified];
    // raw-sql: the policy catalogue is only readable through SQL
    // oxlint-disable-next-line no-await-in-loop -- reason: one catalogue read per table, in order, on one connection
    const rows = (await database
      .em()
      .execute(
        "select c.relforcerowsecurity as forced, p.polpermissive as permissive, " +
          "pg_get_expr(p.polqual, p.polrelid) as qual from pg_class c " +
          "join pg_namespace n on n.oid = c.relnamespace " +
          "left join pg_policy p on p.polrelid = c.oid and p.polname = ? " +
          "where n.nspname = ? and c.relname = ?",
        [`pol_${table}_scope_path`, schema, table],
      )) as PolicyRow[];
    const [row] = rows;
    if (row === undefined) gaps.push(`${qualified}: no such table`);
    else if (row.forced !== true) gaps.push(`${qualified}: row-level security is not forced`);
    else if (row.qual === null) gaps.push(`${qualified}: no pol_${table}_scope_path policy`);
    else if (row.permissive !== false)
      gaps.push(`${qualified}: pol_${table}_scope_path is permissive, so it widens the tenant`);
    else if (!row.qual.includes(SCOPE_PATHS_SETTING))
      gaps.push(`${qualified}: pol_${table}_scope_path does not read ${SCOPE_PATHS_SETTING}`);
  }
  if (gaps.length > 0)
    throw new Error(
      `subtree isolation gaps (add t.belongsToScope() to each table's migration):\n${gaps.join("\n")}`,
    );
}
