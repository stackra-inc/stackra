/**
 * Stackra file contract:
 * Purpose: `PackageLocation`, where an installed `@stackra/*` package was found: its folder, its version and, when it
 *          was found in a child folder of the working directory (a workspace root), that child folder.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** An installed package's folder. */
export type PackageLocation = {
  /** The absolute folder the package is installed in. */
  readonly dir: string;
  /** The version in the package's manifest, or null when it has none. */
  readonly version: string | null;
  /** The child folder of the working directory the package was found under, or null when found above it. */
  readonly workspaceChild: string | null;
};
