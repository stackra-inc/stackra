/**
 * Stackra file contract:
 * Purpose: `AssetManifestEntry`, one generated file in the asset manifest; an app asset kit run also says whether the
 *          file was made from a Stackra placeholder, which the release gate reads.
 * Boundary: a type in the leaf entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: generated files never committed; the app asset kit, decision D6).
 */
import type { BrandOutput } from "#contracts/enums/brand-output.enum";

/**
 * One generated file.
 *
 * @example
 * const entry: AssetManifestEntry = { path: "icons/icon-1024.png", output: BrandOutput.AppIcon, sha256: "…", bytes: 1 };
 */
export interface AssetManifestEntry {
  /** Path relative to the output folder, `/`-separated. */
  readonly path: string;

  /** The kind that produced it. */
  readonly output: BrandOutput;

  /** Hex SHA-256 of the file's bytes. */
  readonly sha256: string;

  /** Size in bytes. */
  readonly bytes: number;

  /** True when an app asset kit run made it from a Stackra placeholder source; absent in a kit run. */
  readonly placeholder?: boolean;
}
