/**
 * Stackra file contract:
 * Purpose: `ASSET_DEFAULTS`, the fixed places and default values of the app asset kit: the declaration file, the
 *          output folder, where the committed repository images go (decision D3), the README slot block markers, and
 *          the defaults `brand.yaml` documents for the optional keys (background colours, padding).
 * Boundary: data only. Paths are repository-relative.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D1, D3 and D7).
 */

/** The app asset kit's places and defaults. */
export const ASSET_DEFAULTS = Object.freeze({
  /** The sources folder (ADR 0441 decision 4). */
  brandDir: "assets/brand",
  /** The declaration, beside its sources. */
  brandFile: "assets/brand/brand.yaml",
  /** The README whose generated block lists the slots. */
  readme: "assets/brand/README.md",
  /** Where every made file goes; git-ignored, never committed. A folder of its own under `.stackra/brand/`, so an
   *  app run never mixes with Runway's per-surface and per-app brand step folders (`web/<surface>`,
   *  `mobile/<app>`) beside it. */
  outDir: ".stackra/brand/app",
  /** Where the README banners and the social preview are committed, because GitHub reads them from git (D3). Kept
   *  apart from `.github/assets/brand/`, which holds the "Built with Stackra" credit mark, never a placeholder. */
  repositoryDir: ".github/assets/app",
  /** The README block markers; gen rewrites what is between them. */
  blockBegin: "<!-- stackra:assets:begin -->",
  blockEnd: "<!-- stackra:assets:end -->",
  /** Where store art is read from (`assets/store/<app>/…`); never generated (D8). */
  storeDir: "assets/store",
  /** Splash and manifest background when `colors.background` is left out (the Stackra tile backgrounds). */
  background: { light: "#F5F6F3", dark: "#0B0D0F" },
  /** Mark size as a share of the canvas: app icons; adaptive and maskable icons (inside 66 of 108 dp and the 40 %
   *  circle); the notification and monochrome web icons (Android draws status icons about 20 of 24 dp, 0.83); the
   *  splash image. */
  padding: { appIcon: 0.6, adaptive: 0.55, monochrome: 0.83, splash: 0.4 },
  /** The silhouette colour of monochrome slots: Android and the web read only their alpha, and Android's
   *  notification icon must be white. */
  monochrome: "#FFFFFF",
});
