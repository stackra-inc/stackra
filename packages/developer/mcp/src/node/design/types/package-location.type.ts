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
  readonly dir: string;
  readonly version: string | null;
  readonly workspaceChild: string | null;
};
