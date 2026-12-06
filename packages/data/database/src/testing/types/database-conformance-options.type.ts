/**
 * Stackra file contract:
 * Purpose: `DatabaseConformanceOptions`, how a driver's own test runs the shared `Database` suite: the cases it skips
 *          (each documented in the driver's file contract), the NOBYPASSRLS role the cases act as, and the scope each
 *          case runs inside (the Workers invocation scope for the `hyperdrive` driver).
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance plan).
 */

/** The options of `runDatabaseConformance`. */
export interface DatabaseConformanceOptions {
  /** The case ids the driver documents it cannot meet. */
  readonly skip?: readonly string[];

  /**
   * The role each case's transactions take with `set local role`, as created by `databaseConformanceSql(role)`;
   * absent keeps the connected role, which must then be the NOBYPASSRLS role itself.
   */
  readonly role?: string;

  /** Runs each case inside a scope the driver needs (`hyperdriveInvocation`); absent runs it as it is. */
  readonly around?: <T>(work: () => Promise<T>) => Promise<T>;
}
