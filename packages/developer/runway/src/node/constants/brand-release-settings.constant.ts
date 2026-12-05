/**
 * Stackra file contract:
 * Purpose: `BRAND_RELEASE_SETTINGS`, where Runway's production release gate reads the app asset kit's result: the
 *          declaration that turns the gate on and the asset manifest `stackra assets sync` (and `stackra gen`) writes,
 *          whose entries carry `placeholder: true` for every file made from a Stackra mark.
 * Boundary: data only; repository-relative paths, the same values as @stackra/brand-kit's `ASSET_DEFAULTS` (Runway
 *           deliberately takes no dependency on the kit; a test keeps the two in step).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6).
 */

/** The files the gate reads. */
export const BRAND_RELEASE_SETTINGS = Object.freeze({
  /** With this file the repository ships Stackra placeholders until it replaces them. */
  brandFile: "assets/brand/brand.yaml",
  /** The app asset kit's manifest. */
  manifest: ".stackra/brand/app/asset-manifest.json",
});
