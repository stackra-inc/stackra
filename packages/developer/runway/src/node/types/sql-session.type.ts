/**
 * Stackra file contract:
 * Purpose: `SqlSession`, the one SQL seam of the `postgres` and `pigsty` provisioner drivers (ADR
 *          0544 decision 8): a session runs statements and answers rows of a query, as the cluster's admin role
 *          (`SqlConnector` opens one). The default connector is `psqlConnector` (psql, which every
 *          Pigsty node and the admin node carry); a test passes a fake one, so no test needs a database or a network.
 * Boundary: type only. Statements arrive as text built with `quoteIdent` and `quoteLiteral`; the one value that is not
 *           a name or a setting is a SCRAM verifier, never a password. A session never echoes a statement in an error.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 7, 8; proposed, STA-3616).
 */
/** One admin session on one database. */
export interface SqlSession {
  /** Rows of one `SELECT`, each column by name (JSON types: text, number, boolean, null, arrays). */
  readonly query: (sql: string) => Promise<Record<string, unknown>[]>;
  /** Runs statements in order, each in its own transaction (so `CREATE DATABASE` may be one of them). */
  readonly run: (statements: readonly string[]) => Promise<void>;
}
