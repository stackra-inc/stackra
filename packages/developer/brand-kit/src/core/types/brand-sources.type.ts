/**
 * Stackra file contract:
 * Purpose: `BrandSources`, what `readBrandSources` read for one app run: the declaration's bytes and the bytes of each
 *          file it names.
 * Boundary: internal type.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D1).
 */

/**
 * The bytes of one app's brand sources.
 *
 * @example
 * const { bytes, files } = await readBrandSources(root, declaration);
 */
export interface BrandSources {
  /** The declaration's bytes; absent when `assets/brand/brand.yaml` does not exist. */
  readonly bytes?: Uint8Array;

  /** The source files by `assets/brand/`-relative path (a `.icon` folder file by file). */
  readonly files: ReadonlyMap<string, Uint8Array>;

  /** Sources refused before reading (a symlink, a path that leaves `assets/brand/`), one line each. */
  readonly problems?: readonly string[];
}
