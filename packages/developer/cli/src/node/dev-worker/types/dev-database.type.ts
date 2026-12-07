/**
 * Stackra file contract:
 * Purpose: `DevDatabase`, the Postgres a local Workers dev run uses: its connection string, where it came from (the
 *          developer's own `url`, or `pglite` started for the run) and how to stop it.
 * Boundary: a type only. The URL is a value the run passes to `wrangler dev` and the migrator through their
 *           environment; it is never printed or written to a file.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3); STA-3294 (Q10).
 */

/** The database of a local Workers dev run. */
export type DevDatabase = {
  /** The connection string: the Hyperdrive binding's local target and the migrator's direct URL. */
  readonly url: string;

  /** `url` when the developer gave one, `pglite` when the run started PGlite. */
  readonly source: "url" | "pglite";

  /** Stops what the run started; nothing for a given URL. */
  readonly stop: () => Promise<void>;
};
