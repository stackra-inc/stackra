/**
 * Stackra file contract:
 * Purpose: `DevDatabaseSources`, where `devDatabaseAddress` looks for a dev database address, in order: the shell's
 *          variables, the dev facts file, a `--postgres` dev session's server, the running engine. A test replaces each, so no file, engine or daemon of
 *          the machine is read.
 * Boundary: types only; the function in `dev-database-address.function.ts` takes them.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: declarations in their own file); STA-3299; STA-3294 (question 10).
 */
import type { DevPostgresAddress } from "#node/dev-postgres/types/dev-postgres-address.type";
import type { DevPostgresAddressDeps } from "#node/dev-postgres/types/dev-postgres-address-deps.type";

/** The sources of a dev database address, each defaulting to the real one. */
export type DevDatabaseSources = {
  /** The shell's variables (`process.env`): `DATABASE_DIRECT_URL`, then `DATABASE_URL`. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** The address in the dev facts file around the member (`factsDatabaseUrl`). */
  readonly facts?: (cwd: string) => string | undefined;
  /** The member's database on its `--postgres` dev session's server, or why not (`devPostgresDatabaseUrl`). */
  readonly postgres?: (cwd: string, deps: DevPostgresAddressDeps) => DevPostgresAddress | undefined;
  /** The address the running engine gives for the member's database (`engineDatabaseUrl`). */
  readonly engine?: (cwd: string) => string | undefined;
};
