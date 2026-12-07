/**
 * Stackra file contract:
 * Purpose: `BoardCheckOptions`, how `checkBoards` runs: the tsconfig of the type check, whether the compiler may emit,
 *          and icon names the app registers itself (added to `"icons"` of `stackra.config.json` at the project root).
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
};
