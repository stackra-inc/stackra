/**
 * Stackra file contract:
 * Purpose: the shape of one file of the built site, as plan-site.ts plans it (text) or render-share-images.ts draws it
 *          (the share card and icons, bytes; STA-3788), and write-site.ts writes it.
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0284 (hosted static files); STA-3788.
 */

/** One file the Worker will serve (or, for `/_headers`, read as configuration). */
export interface SiteFile {
  /** URL path, starting with `/` (for example `/1.4.0/runway/app.json`); also the path under the assets folder. */
  path: string;
  /** The file's full contents: UTF-8 text, or the bytes of an image. */
  body: string | Uint8Array;
}
