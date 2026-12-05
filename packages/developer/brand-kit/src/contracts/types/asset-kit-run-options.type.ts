/**
 * Stackra file contract:
 * Purpose: `AssetKitRunOptions`, the options of one app asset kit run (`stackra assets sync` and `check`, `stackra gen`
 *          and `gen --check`): the repository root, check mode, the renderer, and whether the committed repository
 *          images and the README slot block are written too.
 * Boundary: a type in the leaf entry; defaults are applied by `runAssetKit`.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D3 and D7).
 */
import type { SvgRenderer } from "#contracts/types/svg-renderer.type";

/**
 * One asset kit run.
 *
 * @example
 * const options: AssetKitRunOptions = { root: ".", check: true };
 */
export interface AssetKitRunOptions {
  /** Repository root. Default: the current directory. */
  readonly root?: string;

  /** Write nothing: build twice (determinism) and compare with the output folder, the committed images and the README
   *  block (drift). */
  readonly check?: boolean;

  /** The rasteriser. Default: resvg (WebAssembly) with no system fonts. */
  readonly render?: SvgRenderer;
}
