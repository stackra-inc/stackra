/**
 * Stackra file contract:
 * Purpose: `SqlConnector`, opens an admin SQL session on one database of a Figentra Data cluster (ADR 0544).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0544 (decisions 7, 8; proposed, STA-3616).
 */
import type { SqlSession } from "#node/types/sql-session.type";

/** Opens a session on `database` (the maintenance database is `postgres`). */
export type SqlConnector = (database: string) => Promise<SqlSession>;
