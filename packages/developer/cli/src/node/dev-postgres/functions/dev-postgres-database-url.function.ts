/**
 * Stackra file contract:
 * Purpose: `devPostgresDatabaseUrl(cwd, deps?)`, where a `stackra db` command finds the member's database while this
 *          member's live `stackra dev` runs in the `--postgres` mode (its session record says `mode: "postgres"` and
 *          names the server): the address is the `--postgres` URL itself, given to `stackra db` as
 *          `STACKRA_DEV_POSTGRES_URL` (the session record keeps no password), with its database set to the one the
 *          engine made for this member on that server, `<database>-<local app id>-run` (`memberDatabaseName`,
 *          `engineLocalAppId`; seen as `example-es33w-run` on 2026-12-05). Undefined when no such session runs, so the
 *          caller goes on to its other sources; a refusal line when the variable is missing, names another server,
 *          the engine's app registry cannot be read (saying so), or the engine has not made the database yet.
 * Boundary: reads the environment, the session record, generated files and the engine's registry; connects to
 *           nothing. The URL goes to the runner's environment only; every refusal names the server without its user
 *           part and the address through `redactDatabaseUrl`, so no line prints the password.
 * Runtime: node
 * Governing contract: STA-3294 (question 10: `stackra db` resolves the address from the flag's URL); STA-3299 (only
 *                     from this member's live session; no secret in the record).
 */
import { DEV_POSTGRES_VARIABLE } from "#node/dev-postgres/constants/dev-postgres-variable.constant";
import { parseDevPostgresUrl } from "#node/dev-postgres/functions/parse-dev-postgres-url.function";
import type { DevPostgres } from "#node/dev-postgres/types/dev-postgres.type";
import type { DevPostgresAddress } from "#node/dev-postgres/types/dev-postgres-address.type";
import type { DevPostgresAddressDeps } from "#node/dev-postgres/types/dev-postgres-address-deps.type";
import { liveDevSession } from "#node/dev-session/functions/live-dev-session.function";
import { engineLocalAppId } from "#node/engine/functions/engine-local-app-id.function";
import { memberDatabaseName } from "#node/engine/functions/member-database-name.function";

/** The line prefix every answer shares, as `devDatabaseAddress`'s own lines have it. */
const PREFIX = "db (dev):";

/**
 * The member database's address on this member's `--postgres` server.
 *
 * @param cwd - the member folder the command runs in.
 * @param deps - the machine's inputs; each defaults to the real one.
 * @returns the address or a refusal line, or undefined when this member's dev session is not in the `--postgres` mode.
 * @example
 * devPostgresDatabaseUrl("/repo/services/example");
 * // { url: "postgresql://postgres:…@127.0.0.1:55433/example-es33w-run" }
 */
export function devPostgresDatabaseUrl(
  cwd: string,
  deps: DevPostgresAddressDeps = {},
): DevPostgresAddress | undefined {
  const session = (deps.session ?? liveDevSession)(cwd);
  if (session?.mode !== "postgres" || session.postgres === undefined) return undefined;
  const server = session.postgres;
  const given = (deps.env ?? process.env)[DEV_POSTGRES_VARIABLE];
  const fix = `set ${DEV_POSTGRES_VARIABLE} to the URL you gave \`stackra dev --postgres\`, or set DATABASE_URL`;
  if (given === undefined || given === "")
    return {
      refusal: `${PREFIX} this member's stackra dev uses the Postgres at ${server}; ${fix}`,
    };
  let postgres: DevPostgres;
  try {
    postgres = parseDevPostgresUrl(given, DEV_POSTGRES_VARIABLE);
  } catch (error) {
    // `parseDevPostgresUrl` shows the address redacted, so its message prints as it is.
    return { refusal: `${PREFIX} ${error instanceof Error ? error.message : String(error)}` };
  }
  if (postgres.server !== server)
    return {
      refusal: `${PREFIX} ${DEV_POSTGRES_VARIABLE} names ${postgres.server}, but this member's stackra dev uses ${server}; ${fix}`,
    };
  const name = (deps.database ?? memberDatabaseName)(cwd);
  let appId: string | undefined;
  try {
    appId = (deps.appId ?? engineLocalAppId)(cwd);
  } catch (error) {
    // A registry that is there but unreadable is its own failure, not a database still to be made (review L4).
    return { refusal: `${PREFIX} ${error instanceof Error ? error.message : String(error)}` };
  }
  if (name === undefined || appId === undefined)
    return {
      refusal: `${PREFIX} the engine has not made this member's database on ${server} yet; wait until \`stackra dev\` says the API is running`,
    };
  // The engine's external driver names the database after the app: `<database>-<local app id>-run`.
  const url = new URL(postgres.url);
  url.pathname = `/${encodeURIComponent(`${name}-${appId}-run`)}`;
  return { url: url.toString() };
}
