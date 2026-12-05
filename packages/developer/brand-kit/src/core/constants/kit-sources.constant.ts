/**
 * Stackra file contract:
 * Purpose: `KIT_SOURCES`, where each source file sits inside a kit folder, so every product kit is read the same way.
 * Boundary: data only; paths are kit-relative and `/`-separated. Optional sources (dark variants, the monochrome
 *           layer, the maskable icon, the dark logo, the social image) fall back as `OUTPUT_SOURCES` and the
 *           generators state. An app asset kit run composes these same paths from `brand.yaml` (`brandKitInput`), so
 *           one set of generators serves a family kit and an app.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: product sources in <repo>/assets/brand).
 */

/** Kit-relative source paths. */
export const KIT_SOURCES = Object.freeze({
  kit: "kit.json",
  readme: "README.md",
  versions: "versions.json",
  seed: "seed.json",
  /** A stackra theme JSON (full export, changes-only diff over the parent theme, or a bare theme). */
  theme: "tokens/theme.json",
  appIconLight: "logos/app-icon/app-icon-light.svg",
  appIconDark: "logos/app-icon/app-icon-dark.svg",
  /** The Android adaptive foreground on a 108 x 108 canvas, art inside the central 66 x 66. */
  adaptiveForeground: "logos/app-icon/adaptive-foreground.svg",
  adaptiveMonochrome: "logos/app-icon/adaptive-monochrome.svg",
  favicon: "logos/favicon/favicon.svg",
  splashLight: "logos/splash/splash-light.svg",
  splashDark: "logos/splash/splash-dark.svg",
  /** The maskable web icon: full-bleed, art inside the central circle of radius 40 % (falls back to the app icon). */
  maskable: "logos/app-icon/maskable.svg",
  /** The one-colour mark as a white silhouette filling most of its square, for the notification and monochrome web
   *  icons (falls back to the adaptive monochrome layer, then the foreground). */
  monochrome: "logos/app-icon/monochrome.svg",
  /** The horizontal logo for light backgrounds (email logo, README banner, social image). */
  logoLight: "logos/logo/logo-light.svg",
  /** The horizontal logo for dark backgrounds (falls back to the light one). */
  logoDark: "logos/logo/logo-dark.svg",
  /** A finished social image; when absent the card is composed from the logo on the light background. */
  social: "logos/social/social.svg",
  /** Folder of TrueType or OpenType fonts used to set store captions. */
  fonts: "fonts",
} as const);
