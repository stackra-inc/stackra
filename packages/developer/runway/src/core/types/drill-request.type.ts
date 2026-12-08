/**
 * Stackra file contract:
 * Purpose: `DrillRequest`, what a restore drill restores and where.
 * Boundary: type only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (Contract section; proposed, STA-3616); ADR 0544 decision 12.
 */
/** One restore drill. */
export interface DrillRequest {
  /** The scratch node the drill restores onto; destroyed afterwards. */
  readonly scratchNode: string;
  /** The point to restore to (ISO time), or the latest. */
  readonly target?: string;
  /** Rows per table sampled for the checksum comparison. */
  readonly sampleRows: number;
}
