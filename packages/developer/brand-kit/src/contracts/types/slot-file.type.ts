/**
 * Stackra file contract:
 * Purpose: `SlotFile`, one file an asset slot is made into (or read from), with its pixel size when it is a raster,
 *          so the slot table, the README block and the size tests read one value.
 * Boundary: a type in the leaf entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit).
 */

/**
 * A slot's file.
 *
 * @example
 * const icon: SlotFile = { path: "icons/ios/app-icon-1024.png", width: 1024, height: 1024 };
 */
export interface SlotFile {
  /** A derived slot: relative to the output folder (`.stackra/brand/app/`); a listed slot: relative to the repository. */
  readonly path: string;

  /** Pixel width of a PNG; absent for SVG, ICO, ICNS, JSON and folders. */
  readonly width?: number;

  /** Pixel height of a PNG. */
  readonly height?: number;
}
