/**
 * Stackra file contract:
 * Purpose: `WebManifestInput`, what `webManifest` writes into a site's `site.webmanifest`: the names, description,
 *          start URL and scope, display mode, theme and background colours, language and direction, and the icons.
 * Boundary: a type only; the optional fields left out are not written.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; the W3C Web Application Manifest; STA-3788.
 */
import type { WebManifestIcon } from "#core/types/web-manifest-icon.type";

/** A site's web manifest. */
export interface WebManifestInput {
  /** The site's full name. */
  readonly name: string;
  /** The name under an installed icon; the full name when left out. */
  readonly shortName?: string | undefined;
  /** One sentence about the site. */
  readonly description?: string | undefined;
  /** Where an opened shortcut starts; `/` when left out. */
  readonly startUrl?: string | undefined;
  /** The paths the manifest covers; `/` when left out. */
  readonly scope?: string | undefined;
  /** How an installed site opens; `browser` (an ordinary tab) when left out. */
  readonly display?: "browser" | "minimal-ui" | "standalone" | "fullscreen" | undefined;
  /** The browser chrome colour. */
  readonly themeColor: string;
  /** The splash background colour. */
  readonly backgroundColor: string;
  /** The default language, a BCP 47 code. */
  readonly lang?: string | undefined;
  /** The default text direction. */
  readonly dir?: "ltr" | "rtl" | "auto" | undefined;
  /** The icons, smallest first. */
  readonly icons: readonly WebManifestIcon[];
}
