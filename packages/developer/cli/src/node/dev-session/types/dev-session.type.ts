/**
 * Stackra file contract:
 * Purpose: `DevSession`, what a running `stackra dev` records about itself in `.stackra/dev-session.json`: the
 *          record's version, its process id, the member folder it serves, when it started, the gateway port its
 *          service runtime serves on, and its database mode: the engine's Docker Postgres, or the server
 *          `stackra dev --postgres` handed the engine (STA-3294), recorded without its user part.
 * Boundary: a type only; no secret is ever part of it: the `--postgres` server is kept as
 *           `postgresql://<host>:<port>/<database>`, with no user or password.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3299 (re-review N1); STA-3294
 *                     (question 10: the mode in the record).
 */

/** One running `stackra dev` of one member. */
export type DevSession = {
  /** The record's shape version: 1. */
  readonly version: 1;
  /** The `stackra dev` process id. */
  readonly pid: number;
  /** The member folder it serves, absolute. */
  readonly cwd: string;
  /** When it started, as an ISO 8601 time. */
  readonly startedAt: string;
  /** The gateway port its service runtime serves on (the dev facts' port, else the engine's default 4000). */
  readonly gatewayPort: number;
  /**
   * The database mode: `docker` (the engine's own Postgres container) or `postgres` (`stackra dev --postgres`). A
   * record written before the mode existed has none, which reads as `docker`.
   */
  readonly mode?: "docker" | "postgres";
  /** In the `postgres` mode, the server as `postgresql://<host>:<port>/<database>`: no user, no password. */
  readonly postgres?: string;
};
