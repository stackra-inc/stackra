/**
 * Stackra file contract:
 * Purpose: `ThemeTokens`, the parsed theme of the installed `@stackra/tokens` with the package's version and folder.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { PackageLocation } from "#node/design/types/package-location.type";
import type { ThemeTokenSet } from "#node/design/types/theme-token-set.type";

/** The theme variables and where they were read. */
export type ThemeTokens = ThemeTokenSet & {
  readonly version: string | null;
  readonly location: PackageLocation;
};
