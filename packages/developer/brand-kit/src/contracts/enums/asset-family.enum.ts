/**
 * Stackra file contract:
 * Purpose: `AssetFamily`, the slot families an app's `assets/brand/brand.yaml` declares in `targets`, so the slot
 *          table, `stackra assets list`, the doctor's Brand group and the release gate show only what this repository
 *          ships.
 * Boundary: an `Enum.of` value plus the type of the same name, in the leaf entry. Which slots sit in which family is
 *           `ASSET_SLOTS` data, never a code here. Codes are snake_case.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D1, D7 and D10); ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * The slot families a `brand.yaml` can name in `targets`.
 *
 * @example
 * const shipsMobile = declaration.targets.includes(AssetFamily.Mobile);
 */
export const AssetFamily = Enum.of({
  /** The README banner and the GitHub social preview (committed: GitHub reads them from git). */
  Repository: "repository",
  /** The logo emails carry. */
  Email: "email",
  /** Favicons, the web manifest and its icons, the Open Graph image and the docs logo. */
  Web: "web",
  /** iOS and Android: app icons, adaptive layers, splash, notification icon and the store art. */
  Mobile: "mobile",
  /** The macOS, Windows and Linux icon files, the tray icons and the installer art. */
  Desktop: "desktop",
});

/** One of the codes above. */
export type AssetFamily = Enum.Value<typeof AssetFamily>;
