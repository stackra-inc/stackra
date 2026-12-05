/**
 * Stackra file contract:
 * Purpose: `DevSession`, what a running `stackra dev` records about itself in `.stackra/dev-session.json`: the
 *          record's version, its process id, the member folder it serves, when it started and the gateway port its
 *          service runtime serves on.
 * Boundary: a type only; no secret is ever part of it.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3299 (re-review N1).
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
};
