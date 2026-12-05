/**
 * Stackra file contract:
 * Purpose: `DevPostgresAddressDeps`, the machine inputs `devPostgresDatabaseUrl` reads: the shell's variables, this
 *          member's live dev session, the member's database name and the engine's local id for the app. A test
 *          replaces each, so no file, process or engine registry of the machine is read.
 * Boundary: types only; the function in `dev-postgres-database-url.function.ts` takes them.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3294 (question 10).
 */
import type { DevSession } from "#node/dev-session/types/dev-session.type";

/** The machine's inputs, each defaulting to the real one. */
export type DevPostgresAddressDeps = {
  /** The shell's variables (`process.env`): `STACKRA_DEV_POSTGRES_URL`. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** This member's live dev session (`liveDevSession`). */
  readonly session?: (cwd: string) => DevSession | undefined;
  /** The member's own database name (`memberDatabaseName`). */
  readonly database?: (cwd: string) => string | undefined;
  /** The engine's local id for the app at the member root (`engineLocalAppId`); throws when its registry is unreadable. */
  readonly appId?: (cwd: string) => string | undefined;
};
