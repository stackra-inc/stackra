/**
 * Stackra file contract:
 * Purpose: `encoreMigrationSql(content)`, the Encore copy of one compiled migration file. Encore's runner appends its
 *          `schema_migrations` insert to each file and sends the two as one query, so every file runs in one implicit
 *          transaction and a concurrent statement fails (SQLSTATE 25001). A file that opens with
 *          `-- stackra:transactional=false` therefore loses that marker, which Encore cannot honour, and each of its
 *          concurrent statements becomes its plain form. Encore also migrates the databases of an app at once, and a
 *          role is the cluster's, not a database's: two services creating `stackra_system_access` at the same moment
 *          make one fail with a unique violation (SQLSTATE 23505), not `duplicate_object`. So each create-if-missing
 *          handler of the Encore copy also lets `unique_violation` pass (STA-2932). And the copy never asks for more than
 *          the migrating role needs (R3b-M1, STA-3273): it creates a role only when `pg_roles` lacks it (Postgres checks
 *          `CREATEROLE` before it sees a duplicate); it grants the system-access role to `current_user` only when that
 *          role cannot already act as it (`SET` from Postgres 16, membership before); it revokes only a grant the
 *          migrating role made to itself (it is the grantor in `pg_auth_members`); and it grants EXECUTE on a system
 *          function to the migrating role as the function's owner (`SET ROLE`, then `RESET ROLE`), since a role that
 *          holds the owner by `SET` alone inherits none of its rights. So a migration role that holds the role by `SET`
 *          membership, with no `CREATEROLE`, no `ADMIN` and no inheritance (Runway's Compose roles), runs the file, and
 *          a single engine role that grants itself the role for a moment still gives it back (found by the roles and
 *          migrator integration test, round 6). Any other file is returned as it is.
 * Boundary: pure; only the Encore copy goes through it, so `.stackra/migrations` keeps the online form that
 *           `stackra db migrate` applies, and the migration lock (SHA-256 of the compiled files) never moves. Encore
 *           records applied migrations by number only, so a changed copy of an applied one is not run again.
 * Runtime: isomorphic
 * Governing contract: ADR 0159 (decision 3; the amendments of 2026-10-24 and 2026-11-10); ADR 0091 (amendment of
 *                     2026-11-30: several services in one Encore app); STA-2932.
 */

/** The header `emitMigrations` opens a non-transactional step with. */
const NON_TRANSACTIONAL = "-- stackra:transactional=false\n";

/** The statements Postgres refuses in a transaction while they say `concurrently`. */
const CONCURRENT =
  /\b(create\s+(?:unique\s+)?index|drop\s+index|reindex\s+(?:index|table|schema|database|system)|refresh\s+materialized\s+view)\s+concurrently\b/gi;

/** The handler of a create-if-missing block (`systemAccessRoleSql`), and the one the Encore copy writes. */
const ROLE_EXISTS = /exception when duplicate_object then null;/gi;
const ROLE_EXISTS_RACED =
  "exception when duplicate_object or unique_violation then null; -- another database of the app may create it at the same moment";

/** A role created with no guard: `  create role "<name>" <attributes>;` inside a create-if-missing block. */
const CREATE_ROLE = /^([ \t]*)create role "([^"]+)" ([^;\n]*);$/gim;

/** The temporary grant of a role to the migrating role, and its revoke, as a system function's compiled steps write them. */
const GRANT_TO_SELF = /^grant "([^"]+)" to current_user;$/gim;
const REVOKE_FROM_SELF = /^revoke "([^"]+)" from current_user;$/gim;

/** The grant of EXECUTE on a system function to the migrating role, as a system function's compiled steps write it. */
const GRANT_EXECUTE_TO_SELF = /^grant execute on function (.+) to current_user;$/gim;

/** A text literal of `text`. */
const literal = (text: string): string => `'${text.replaceAll("'", "''")}'`;

/**
 * The EXECUTE grant made as the function's owner: the system-access role owns the function by now, and a migrating role
 * that holds it by `SET` membership with no inheritance (Runway's Compose roles) has no right of its own to grant on
 * it, so the grant is made after `SET ROLE` to the owner, then the role is reset. A role that owns the function, or
 * cannot become its owner, grants as itself, as before.
 */
const grantExecuteGuard = (signature: string): string =>
  [
    "do $execute$ declare me text := current_user; owner text; begin",
    `  select pg_get_userbyid(proowner) into owner from pg_proc where oid = ${literal(signature)}::regprocedure;`,
    "  if owner <> me and pg_has_role(me, owner, 'MEMBER') then execute format('set role %I', owner); end if;",
    `  execute format(${literal(`grant execute on function ${signature} to %I`)}, me);`,
    "  reset role;",
    "end $execute$;",
  ].join("\n");

/** The grant guard: from Postgres 16 the migrating role needs `SET` on the role, before that membership. */
const grantGuard = (name: string): string =>
  [
    "do $grant$ begin",
    "  if current_setting('server_version_num')::int >= 160000 then",
    `    if not pg_has_role(current_user, '${name}', 'SET') then grant "${name}" to current_user; end if;`,
    `  elsif not pg_has_role(current_user, '${name}', 'MEMBER') then grant "${name}" to current_user;`,
    "  end if;",
    "end $grant$;",
  ].join("\n");

/** The revoke guard: it undoes only a grant the migrating role made to itself (it is that grant's grantor). */
const revokeGuard = (name: string): string =>
  [
    "do $revoke$ begin",
    "  if exists (select from pg_auth_members m join pg_roles r on r.oid = m.roleid",
    "      join pg_roles self on self.oid = m.member and self.oid = m.grantor",
    `      where r.rolname = '${name}' and self.rolname = current_user) then`,
    `    revoke "${name}" from current_user;`,
    "  end if;",
    "end $revoke$;",
  ].join("\n");

/** The line that replaces the marker, so the copy says why it differs from `.stackra/migrations`. */
const NOTE =
  "-- Encore runs this file in one transaction, so its online build is the plain form here (ADR 0159).\n";

/**
 * The content Encore applies for the compiled migration file `content`.
 *
 * @param content - one `.up.sql` or `.down.sql` file as `emitMigrations` wrote it.
 * @example
 * encoreMigrationSql('-- stackra:transactional=false\ncreate index concurrently "i" on "a" ("b");\n');
 * // '-- Encore runs this file in one transaction, …\ncreate index "i" on "a" ("b");\n'
 */
export function encoreMigrationSql(content: string): string {
  const raced = content
    .replace(ROLE_EXISTS, ROLE_EXISTS_RACED)
    .replace(
      CREATE_ROLE,
      (_line, indent: string, name: string, attributes: string) =>
        `${indent}if not exists (select from pg_roles where rolname = '${name}') then\n` +
        `${indent}  create role "${name}" ${attributes};\n` +
        `${indent}end if;`,
    )
    .replace(GRANT_TO_SELF, (_line, name: string) => grantGuard(name))
    .replace(GRANT_EXECUTE_TO_SELF, (_line, signature: string) => grantExecuteGuard(signature))
    .replace(REVOKE_FROM_SELF, (_line, name: string) => revokeGuard(name));
  if (!raced.startsWith(NON_TRANSACTIONAL)) return raced;
  return NOTE + raced.slice(NON_TRANSACTIONAL.length).replace(CONCURRENT, "$1");
}
