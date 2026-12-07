/**
 * Stackra file contract:
 * Purpose: `assertDirectConnection`, the guard migrations and seeds run before they connect: refuses a connection string
 *          that reaches Postgres through a transaction pool (a Hyperdrive host, or one whose options name a pooler),
 *          because the migration session takes a session-level advisory lock and session `SET`s that a pool does not
 *          keep (ADR 0542 decision 3).
 * Boundary: pure; reads the URL only, never connects, and names the host in its error, never the credential. The
 *           pooled hosts it refuses are the host suffixes of config `database.hyperdrive.pooledHosts`, passed in, so
 *           no vendor host is a literal here. A suffix with a leading dot (`.hyperdrive.local`) matches any host under
 *           it; one without matches that host and any host under it. The pooler options it refuses are query
 *           parameters that only a pooled connection carries (`pgbouncer=true`, `pool_mode`, `pooler`): a direct URL
 *           has none of them. A socket-path URL (`postgres:///app?host=/run/postgresql`) is checked by its `host`
 *           parameter. A string that is not a `postgres:`/`postgresql:` URL is refused too: the migration runner
 *           connects with a URL, so anything else is a mistake to stop before it opens a session.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3); ADR 0159 (migrations).
 */

/** The query parameters only a pooled connection string carries, by lower-case name. */
const POOLER_PARAMETERS = new Set(["pgbouncer", "pool_mode", "pooler"]);

/** The values that switch a boolean-looking pooler parameter off (`pgbouncer=false`). */
const OFF = new Set(["", "0", "false", "off", "no"]);

/** The URL schemes a Postgres connection string uses. */
const SCHEMES = new Set(["postgres:", "postgresql:"]);

/**
 * Whether `host` is `suffix` or a host under it, ignoring case.
 *
 * @example
 * underHost("abc.hyperdrive.local", ".hyperdrive.local"); // true
 */
function underHost(host: string, suffix: string): boolean {
  const wanted = suffix.toLowerCase().replace(/^\.+/, "");
  if (wanted === "") return false;
  const name = host.toLowerCase();
  return name === wanted || name.endsWith(`.${wanted}`);
}

/**
 * Returns when `url` is a direct connection.
 *
 * @throws RangeError when `url` is not a Postgres URL, its host is one of `pooledHosts` (or under one), or it carries a
 *         pooler option. The message names the host or the option, never the user or password.
 * @example
 * assertDirectConnection(directDatabaseUrl(), config.hyperdrive.pooledHosts);
 */
export function assertDirectConnection(url: string, pooledHosts: readonly string[]): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    // reason: the message never repeats the string, which may hold a password
    throw new RangeError(
      "The migration connection string is not a postgres:// URL: set DATABASE_DIRECT_URL to the direct URL of the database",
    );
  }
  if (!SCHEMES.has(parsed.protocol))
    throw new RangeError(
      `The migration connection string uses ${parsed.protocol}, not postgres://: set DATABASE_DIRECT_URL to the direct URL of the database`,
    );
  // a socket-path URL names its host in the query string; libpq takes the last one given. A postgres:// host is opaque
  // to the URL parser, which keeps its case, so each is lower-cased here: the error names the host as DNS reads it.
  const hosts = [parsed.hostname, ...parsed.searchParams.getAll("host")]
    .filter((host) => host !== "")
    .map((host) => host.toLowerCase());
  for (const host of hosts) {
    const pooled = pooledHosts.find((suffix) => underHost(host, suffix));
    if (pooled !== undefined)
      throw new RangeError(
        `Migrations and seeds need a direct connection, but host ${host} is a pooled host (database.hyperdrive.pooledHosts has ${pooled}): run them over DATABASE_DIRECT_URL, never through Hyperdrive or a transaction pool`,
      );
  }
  for (const [name, value] of parsed.searchParams) {
    const key = name.toLowerCase();
    if (!POOLER_PARAMETERS.has(key)) continue;
    if (key === "pgbouncer" && OFF.has(value.toLowerCase())) continue;
    throw new RangeError(
      `Migrations and seeds need a direct connection, but the connection string sets the pooler option ${name}: run them over DATABASE_DIRECT_URL, never through a transaction pool`,
    );
  }
}
