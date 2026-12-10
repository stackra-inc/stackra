/**
 * Stackra file contract:
 * Purpose: the sixth migration of the access-log package (STA-3977 F1): makes `access_log.access_log_entries` and
 *          `access_log.audit_log_entries` delete-proof as well as update-proof. Rows leave only through the two purge
 *          functions, each with a retention floor the database enforces:
 *          - `refuse_delete()`, a row trigger on both tables, refuses a DELETE unless the transaction's
 *            `access_log.purging` setting is `on`, which only the purge functions set; it binds every role, the table
 *            owner included;
 *          - `refuse_truncate()`, a statement trigger on both tables, refuses every TRUNCATE;
 *          - `purge_access_log_entries(cutoff)` and `purge_audit_log_entries(cutoff)`, `SECURITY DEFINER` functions
 *            owned by the migrating role (the tables' owner), delete the rows recorded before `cutoff` in the caller's
 *            tenant (the forced row-level security still applies to the owner) and refuse a cutoff inside 90 days
 *            (access records) or 365 days (the write audit), whatever the caller's config says;
 *          - every role other than the owner loses UPDATE, DELETE and TRUNCATE on both tables, including a role that
 *            holds them through default privileges (Pigsty's `dbrole_readwrite`), so the runtime login cannot delete
 *            a row even with a crafted setting; PUBLIC keeps EXECUTE on the purge functions, which only ever enforce
 *            the retention floor.
 * Boundary: a frozen snapshot, never edited once on main: it imports only @stackra/database and every name is a
 *           literal. The revoke walks the tables' ACLs (`aclexplode`), so it names no deployment role. When the app
 *           connects as the table owner (a single-role dev database), the grants cannot bind it and the triggers are
 *           the guard; a deployment connects as a separate login (Runway's `app` login, ADR 0544), which the revoke
 *           binds. The grants have no inverse (`false`): a dev rebuild recreates the tables. No `down()`: gen derives
 *           the dev inverse of the rest; production is forward only.
 * Runtime: node
 * Governing contract: ADR 0159 (as amended: snapshots, `schema.sql` with `inverse`); ADR 0212 (decisions 3 and 6,
 *                     amendment of 2026-12-09: delete-proof storage, retention through purge functions); ADR 0544
 *                     (decision 3: separate logins); STA-3977.
 */
import { Migration, type SchemaBuilder } from "@stackra/database";

/** The two chained tables, schema-qualified and quoted. */
const TABLES = {
  access: '"access_log"."access_log_entries"',
  audit: '"access_log"."audit_log_entries"',
} as const;

/** Adds the delete and truncate guards, the purge functions and the revokes. */
export class RefuseDeleteAndTruncateMigration extends Migration {
  /** The trigger functions, the triggers, the purge functions, then the grants. */
  up(schema: SchemaBuilder): void {
    schema.sql(
      [
        'create function "access_log"."refuse_delete"() returns trigger language plpgsql as $$',
        "begin",
        "  -- only a purge function sets this, for its own transaction",
        "  if current_setting('access_log.purging', true) = 'on' then",
        "    return old;",
        "  end if;",
        "  raise exception '%.% is append-only: rows leave only through its purge function', tg_table_schema, tg_table_name",
        "    using errcode = '42501';",
        "end $$",
      ].join("\n"),
      { inverse: 'drop function if exists "access_log"."refuse_delete"()' },
    );
    schema.sql(
      [
        'create function "access_log"."refuse_truncate"() returns trigger language plpgsql as $$',
        "begin",
        "  raise exception '%.% is append-only: it is never truncated', tg_table_schema, tg_table_name",
        "    using errcode = '42501';",
        "end $$",
      ].join("\n"),
      { inverse: 'drop function if exists "access_log"."refuse_truncate"()' },
    );
    for (const [table, qualified] of [
      ["access_log_entries", TABLES.access],
      ["audit_log_entries", TABLES.audit],
    ] as const) {
      schema.sql(
        `create trigger "trg_${table}_refuse_delete" before delete on ${qualified} ` +
          'for each row execute function "access_log"."refuse_delete"()',
        { inverse: `drop trigger if exists "trg_${table}_refuse_delete" on ${qualified}` },
      );
      schema.sql(
        `create trigger "trg_${table}_refuse_truncate" before truncate on ${qualified} ` +
          'for each statement execute function "access_log"."refuse_truncate"()',
        { inverse: `drop trigger if exists "trg_${table}_refuse_truncate" on ${qualified}` },
      );
    }
    for (const [name, qualified, days] of [
      ["purge_access_log_entries", TABLES.access, 90],
      ["purge_audit_log_entries", TABLES.audit, 365],
    ] as const) {
      schema.sql(
        [
          `create function "access_log"."${name}"(cutoff timestamptz) returns bigint`,
          "language plpgsql security definer set search_path = pg_catalog, pg_temp as $$",
          "declare",
          "  deleted bigint;",
          "begin",
          `  if cutoff is null or cutoff > now() - interval '${days} days' then`,
          `    raise exception 'a purge of ${qualified.replaceAll('"', "")} keeps at least ${days} days' using errcode = '22023';`,
          "  end if;",
          "  perform set_config('access_log.purging', 'on', true);",
          `  delete from ${qualified} where "at" < cutoff;`,
          "  get diagnostics deleted = row_count;",
          "  perform set_config('access_log.purging', 'off', true);",
          "  return deleted;",
          "end $$",
        ].join("\n"),
        { inverse: `drop function if exists "access_log"."${name}"(timestamptz)` },
      );
    }
    schema.sql(
      [
        "do $$",
        "declare",
        "  grant_row record;",
        "begin",
        "  -- every grantee but the owner loses the three writes an append-only table refuses",
        "  for grant_row in",
        "    select distinct c.oid::regclass::text as tbl, a.grantee",
        "    from pg_class c cross join lateral aclexplode(c.relacl) a",
        `    where c.oid in ('${TABLES.access}'::regclass, '${TABLES.audit}'::regclass)`,
        "      and a.privilege_type in ('UPDATE', 'DELETE', 'TRUNCATE')",
        "      and a.grantee <> c.relowner",
        "  loop",
        "    if grant_row.grantee = 0 then",
        "      execute format('revoke update, delete, truncate on %s from public', grant_row.tbl);",
        "    else",
        "      execute format('revoke update, delete, truncate on %s from %I', grant_row.tbl,",
        "        (select rolname from pg_roles where oid = grant_row.grantee));",
        "    end if;",
        "  end loop;",
        "end $$",
      ].join("\n"),
      { inverse: false },
    );
  }
}
