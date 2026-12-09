/**
 * Stackra file contract:
 * Purpose: `WebManifestIcon`, one icon of a site's `site.webmanifest` (`webManifest`): its path, size, media type and
 *          purpose.
 * Boundary: a type only; `purpose` left out is not written.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; the W3C Web Application Manifest; STA-3788.
 */

/** One manifest icon. */
export interface WebManifestIcon {
  /** The icon's path or URL. */
  readonly src: string;
  /** Its size, `"192x192"`. */
  readonly sizes: string;
  /** Its media type, `"image/png"`. */
  readonly type: string;
  /** `any`, `maskable` or `monochrome`. */
  readonly purpose?: string | undefined;
}
