/**
 * Stackra file contract:
 * Purpose: `DatabaseConformanceContext`, what each case of `runDatabaseConformance` runs with: the driver under test,
 *          the NOBYPASSRLS role its transactions take (`set local role`), and the tag that keeps this run's rows apart
 *          from any other run's in the shared conformance table.
 * Boundary: a type only, internal to the suite.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */
import type { Database } from "#core/ports/database.port";

/** One case's subject. */
export interface DatabaseConformanceContext {
  /** The connected driver under test. */
  readonly database: Database;

  /** The role each transaction takes before it reads or writes the table; `undefined` keeps the connected role. */
  readonly role: string | undefined;

  /** The prefix of every row id this case writes, unique per case run. */
  readonly tag: string;
}
