/**
 * Stackra file contract:
 * Purpose: `assertDirectConnection`, the guard migrations and seeds run before they connect: refuses a connection string
 *          that reaches Postgres through a transaction pool (a Hyperdrive host, or one whose options name a pooler),
 *          because the migration session takes a session-level advisory lock and session `SET`s that a pool does not
 *          keep (ADR 0542 decision 3).
 * Boundary: pure; reads the URL only, never connects, and names the host in its error, never the credential. The
 *           pooled hosts it refuses are the host suffixes of config `database.hyperdrive.pooledHosts`, passed in, so
 *           no vendor host is a literal here.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3); ADR 0159 (migrations).
 */

/**
 * Returns when `url` is a direct connection.
 *
 * @throws Error always, until lane `data` (STA-3397) fills it; then a `RangeError` for a pooled connection.
 * @example
 * assertDirectConnection(directDatabaseUrl(), config.hyperdrive.pooledHosts);
 */
export function assertDirectConnection(_url: string, _pooledHosts: readonly string[]): void {
  throw new Error("not implemented in contract: assertDirectConnection (STA-3397, lane data)");
}
