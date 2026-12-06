/**
 * Stackra file contract:
 * Purpose: `HyperdriveBinding`, a Cloudflare Hyperdrive binding as @stackra/database reads it: the connection string
 *          that reaches the origin Postgres through Hyperdrive's pool.
 * Boundary: a type only, structurally the runtime's own `Hyperdrive`, so this package needs no Workers type package.
 *           The string carries a credential, so it is never logged.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3).
 */

/** A Hyperdrive binding. */
export interface HyperdriveBinding {
  /** The connection string of this invocation's pooled connection. */
  readonly connectionString: string;
}
