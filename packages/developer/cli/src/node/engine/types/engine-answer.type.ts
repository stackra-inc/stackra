/**
 * Stackra file contract:
 * Purpose: `EngineAnswer`, what one engine command answered `engineDatabaseUrl`: its exit status and its standard
 *          output.
 * Boundary: a type only; the output may hold a connection string with its password, so it is never printed as is.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3299.
 */

/** What the engine answered: its exit status and its standard output. */
export type EngineAnswer = {
  /** The exit status; null when the engine was stopped (the 15 s limit) before it exited. */
  readonly status: number | null;
  /** Everything it wrote to standard output, as text. */
  readonly stdout: string;
};
