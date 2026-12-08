/**
 * Stackra file contract:
 * Purpose: `SHARED_SESSIONS`, the ORM drivers whose database serves one Postgres session per unit of work (STA-3793):
 *          the Hyperdrive driver connected with `singleSession` for a local `stackra dev` run on PGlite, which serves
 *          one session behind its multiplexer. There a `requiresNew` transaction inside a running one cannot take a
 *          second connection (the second session would wait on the first's transaction forever), so it runs as a
 *          savepoint of the running transaction instead (`sharesSession`, `runInSharedSession`).
 * Boundary: keyed by the ORM driver, as `CONNECTION_GATES` is, so every fork of the connected entity manager finds it.
 *           Only `HyperdriveDatabaseDriver.connect` adds to it, and only when asked for `singleSession`; a deployed
 *           database is never in it, so its `requiresNew` keeps a connection of its own.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3); ADR 0136 (decision 2: `requiresNew`); STA-3793.
 */

/** The ORM drivers of the databases that serve one session per unit of work. */
export const SHARED_SESSIONS = new WeakSet<object>();
