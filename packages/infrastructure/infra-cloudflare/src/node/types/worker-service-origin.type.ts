/**
 * Stackra file contract:
 * Purpose: `WorkerServiceOrigin`, where the database a generated Workers service's Hyperdrive configuration fronts
 *          lives: host, port, database, user and scheme as runway values, and the password always as a `ref:` into the
 *          stack config.
 * Boundary: a type only; `workerServiceResources` refuses a literal password.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3); ADR 0171 (decision 6); ADR 0173.
 */

/** Where the database the Hyperdrive configuration fronts lives; each a runway value (a literal or `ref:<path>`). */
export interface WorkerServiceOrigin {
  /** The database host (reachable from Cloudflare; never a pooled Hyperdrive host). */
  readonly host: string;
  /** The port (5432 by default). */
  readonly port?: string | number | undefined;
  /** The database name. */
  readonly database: string;
  /** The role the Worker connects as (the NOBYPASSRLS service role, `stackra_app`). */
  readonly user: string;
  /** The role's password: always a `ref:` into the stack config, read as a Pulumi secret. */
  readonly password: string;
  /** `postgres` or `postgresql` (default `postgres`). */
  readonly scheme?: "postgres" | "postgresql" | undefined;
}
