/**
 * Stackra file contract:
 * Purpose: `KIT_OUTPUTS`, the outputs a family kit run (`stackra-brand-kit`, `runBrandKit`) makes when `--outputs`
 *          names none: the eight it made before the app asset kit, so an existing kit keeps building without the new
 *          sources (the logo, the maskable icon). The new outputs are made when named, and by every app run.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit keeps existing kits' behaviour).
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";

/** The default outputs of a kit run. */
export const KIT_OUTPUTS: readonly BrandOutput[] = Object.freeze([
  BrandOutput.Tokens,
  BrandOutput.HerouiCss,
  BrandOutput.AppIcon,
  BrandOutput.AdaptiveIcon,
  BrandOutput.Splash,
  BrandOutput.Favicon,
  BrandOutput.WebManifest,
  BrandOutput.StoreFrame,
]);
