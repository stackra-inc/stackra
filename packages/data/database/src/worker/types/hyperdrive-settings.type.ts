/**
 * Stackra file contract:
 * Purpose: `HyperdriveSettings`, what a connected `HyperdriveDatabaseDriver` keeps for opening each invocation's
 *          connections: the binding it reads the connection string from, how many connections an invocation may open,
 *          how deep a chain of them nests and how long a transaction waits for one.
 * Boundary: a type only, internal to the `./worker` entry; resolved once by `connect` from `HyperdriveDatabaseOptions`
 *           and the config defaults. No connection string: it is read from the binding at every invocation.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3); ADR 0473 (the 2026-11-26 note: the gate).
 */

/** How each invocation opens its connections. */
export interface HyperdriveSettings {
  /** The Hyperdrive binding name. */
  readonly binding: string;

  /** The most connections one invocation opens. */
  readonly connections: number;

  /** The deepest chain of connections one unit of work holds at once. */
  readonly nesting: number;

  /** How long a transaction waits for its place, in milliseconds. */
  readonly waitMs: number;
}
