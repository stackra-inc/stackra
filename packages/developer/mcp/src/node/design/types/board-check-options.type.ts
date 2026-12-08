/**
 * Stackra file contract:
 * Purpose: `BoardCheckOptions`, how `checkBoards` runs: the tsconfig of the type check, whether the compiler may emit,
 *          icon names the app registers itself (added to `"icons"` of `stackra.config.json` at the project root) and
 *          how long one compiler run may take.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** Options of `checkBoards`. */
export type BoardCheckOptions = {
  /** The tsconfig, relative to the project folder; defaults to `tsconfig.json`. */
  readonly tsconfig?: string;
  /** Pass `--noEmit` (and turn incremental and composite off), so the check writes nothing. */
  readonly noEmit?: boolean;
  /** Icon names the app registers itself, so they are not unknown. */
  readonly extraIcons?: readonly string[];
  /**
   * How long one compiler run may take, in milliseconds, before it is stopped and reported as an `environment` error;
   * defaults to `BOARD_CHECK_TIMEOUT_MS`.
   */
  readonly timeoutMs?: number;
};
