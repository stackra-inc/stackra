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
  readonly web: readonly string[];
  readonly native: readonly string[];
  readonly version: string | null;
  readonly location: PackageLocation;
};
