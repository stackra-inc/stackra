/**
 * Stackra file contract:
 * Purpose: `webManifest`, the text of a site's `site.webmanifest` (W3C Web Application Manifest): names, description,
 *          start URL, scope, display mode, colours, language, direction and icons, as pretty JSON with a final newline.
 * Boundary: a pure function; keys are written in a fixed order so the file is byte-stable between builds. A manifest
 *           with no icon is refused: browsers ignore one for install and home-screen use.
 * Runtime: isomorphic
 * Governing contract: ADR 0301; the W3C Web Application Manifest; STA-3788.
 */
import type { WebManifestInput } from "#core/types/web-manifest-input.type";

/**
 * The manifest text of `site`.
 *
 * @example
 * webManifest({ name: "Acme Docs", themeColor: "#0B0D0F", backgroundColor: "#F5F6F3",
 *   icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }] });
 * @throws RangeError when `icons` is empty.
 */
export function webManifest(site: WebManifestInput): string {
  if (site.icons.length === 0) throw new RangeError("A web manifest names at least one icon");
  const manifest = {
    name: site.name,
    short_name: site.shortName ?? site.name,
    ...(site.description === undefined ? {} : { description: site.description }),
    start_url: site.startUrl ?? "/",
    scope: site.scope ?? "/",
    display: site.display ?? "browser",
    theme_color: site.themeColor,
    background_color: site.backgroundColor,
    ...(site.lang === undefined ? {} : { lang: site.lang }),
    ...(site.dir === undefined ? {} : { dir: site.dir }),
    icons: site.icons.map((icon) => ({
      src: icon.src,
      sizes: icon.sizes,
      type: icon.type,
      ...(icon.purpose === undefined ? {} : { purpose: icon.purpose }),
    })),
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
