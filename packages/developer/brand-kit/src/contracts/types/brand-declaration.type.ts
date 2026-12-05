/**
 * Stackra file contract:
 * Purpose: `BrandDeclaration`, the shape of an app's `assets/brand/brand.yaml` once read and checked: the product
 *          name, the square mark, the optional one-colour mark, the horizontal logo, the colours, the optional
 *          per-slot overrides, the composition padding and the slot families (`targets`) the repository ships.
 * Boundary: a type in the leaf entry. Paths are relative to `assets/brand/`. Validating a file against it is
 *           `parseBrandYaml`'s job (the zod schema `BRAND_YAML_SCHEMA`, mirrored by `schema/brand.json`).
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D1 and D2); STA-1383 (`LocalizedText`).
 */
import type { LocalizedText } from "@stackra/contracts";

import type { AssetFamily } from "#contracts/enums/asset-family.enum";

/**
 * A read `brand.yaml`.
 *
 * @example
 * const declaration: BrandDeclaration = {
 *   version: 1,
 *   name: { en: "Acme" },
 *   mark: "mark.svg",
 *   colors: { brand: "#1C1E21", onBrand: "#E2E9F0" },
 *   targets: ["repository", "email"],
 * };
 */
export interface BrandDeclaration {
  /** The `$schema` reference editors and `stackra validate` read; optional. */
  readonly $schema?: string;

  /** File format version; only 1 exists. */
  readonly version: 1;

  /** The product name per locale (home screen, web manifest); English is required. */
  readonly name: LocalizedText & { readonly en: string };

  /** The short name under the icon, at most 12 characters per locale. Default: `name`. */
  readonly shortName?: LocalizedText & { readonly en: string };

  /** The square symbol every icon is made from (SVG, or a PNG of at least 1024 x 1024). */
  readonly mark: string;

  /** A one-colour mark for themed icons, the notification icon and the monochrome web icon. Default: `mark`. */
  readonly markMono?: string;

  /** The horizontal logo for the README banner, the email logo and the social image. */
  readonly logo?: {
    /** The logo for light backgrounds. */
    readonly light: string;
    /** The logo for dark backgrounds. Default: `light`. */
    readonly dark?: string;
  };

  /** The colours every composed slot uses (`#RRGGBB`). */
  readonly colors: {
    /** The icon background and the Android adaptive background; opaque. */
    readonly brand: string;
    /** The mark's colour on `brand`, checked for at least 3:1 against it. Optional and informative: no slot is filled
     *  with it (monochrome slots are white, as Android's notification icon must be). */
    readonly onBrand?: string;
    /** Splash and manifest background, light and dark. Default: Stackra's `#F5F6F3` and `#0B0D0F`. */
    readonly background?: { readonly light: string; readonly dark: string };
    /** The browser toolbar colour (manifest `theme_color`). Default: `brand`. */
    readonly theme?: string;
  };

  /** Files that replace a composed slot; paths relative to `assets/brand/`. */
  readonly overrides?: {
    /** A finished 1024 x 1024 app icon (opaque, square corners) instead of `mark` on `colors.brand`. */
    readonly appIcon?: string;
    /** An Icon Composer `.icon` folder for iOS; copied, never generated. */
    readonly iosIconComposer?: string;
    /** A finished 1200 x 630 social image instead of the composed card. */
    readonly social?: string;
    /** The splash art instead of `mark`; the platform adds the background. */
    readonly splash?: string;
  };

  /** Where the mark sits inside composed images, as a share of the canvas side. */
  readonly padding?: {
    /** App icons. Default 0.6. */
    readonly appIcon?: number;
    /** Android adaptive and maskable icons (inside their safe zones), at most 0.56. Default 0.55. */
    readonly adaptive?: number;
    /** The notification and monochrome web icons. Default 0.83. */
    readonly monochrome?: number;
    /** The splash image. Default 0.4. */
    readonly splash?: number;
  };

  /** The slot families this repository ships. */
  readonly targets: readonly AssetFamily[];
}
