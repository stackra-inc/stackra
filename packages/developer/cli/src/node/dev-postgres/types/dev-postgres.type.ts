/**
 * Stackra file contract:
 * Purpose: `DevPostgres`, the Postgres server `stackra dev --postgres <url>` hands the engine instead of its Docker
 *          container, as `parseDevPostgresUrl` checked it: the address as given, its parts, and `server`, the same
 *          address without its user part, which is safe to print and to record.
 * Boundary: a type only. `url` and `password` carry the secret: they go into process environments only, never into
 *           output or a file; print `server` or `redactDatabaseUrl(url)`.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3294 (question 10).
 */

/** A checked dev Postgres address. */
export type DevPostgres = {
  /** The address as given, password included: never printed. */
  readonly url: string;
  /** The host name (an IPv6 address keeps its brackets, as the URL parser gives it). */
  readonly host: string;
  /** The port: the URL's, or Postgres's default 5432. */
  readonly port: number;
  /** The login the engine provisions with; it must be allowed to create databases and roles. */
  readonly user: string;
  /** Its password (empty for a server that trusts local logins): never printed. */
  readonly password: string;
  /** The database the engine's admin connection opens: the URL's, or `postgres`. */
  readonly database: string;
  /** `postgresql://<host>:<port>/<database>`, with no user part: safe to print and to record. */
  readonly server: string;
};
