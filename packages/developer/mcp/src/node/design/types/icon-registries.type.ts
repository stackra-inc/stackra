/**
 * Stackra file contract:
 * Purpose: `IconRegistries`, the icon names the installed `@stackra/ui` draws by default: the keys of its web and native
 *          `UI_ICONS` registries, with the package's version and folder.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3660.
 */
import type { PackageLocation } from "#node/design/types/package-location.type";

/** The default icon names, per platform. */
export type IconRegistries = {
  /** The icon names the web icon registry registers by default. */
  readonly web: readonly string[];
  /** The icon names the native icon registry registers by default. */
  readonly native: readonly string[];
  /** The installed icons package version, or null when it has none. */
  readonly version: string | null;
  /** Where the icons package was found on disk. */
  readonly location: PackageLocation;
};
