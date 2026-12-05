/**
 * Stackra file contract:
 * Purpose: `OUTPUT_SOURCES`, the kit sources each output kind needs, so the kit file checklist only asks for what the
 *          selected outputs read.
 * Boundary: data only. `theme` is the kit theme; every other key names a `KIT_SOURCES` file. Only the sources
 *           without a fallback are listed (the maskable icon falls back to the app icon, the notification icon to the
 *           adaptive foreground, the dark logo to the light one).
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended).
 */
import { BrandOutput } from "#contracts/enums/brand-output.enum";
import type { KitSource } from "#core/types/kit-source.type";

/** Required sources per output kind. */
export const OUTPUT_SOURCES: Readonly<Record<BrandOutput, readonly KitSource[]>> = Object.freeze({
  [BrandOutput.Tokens]: ["theme"],
  [BrandOutput.HerouiCss]: ["theme"],
  [BrandOutput.AppIcon]: ["appIconLight"],
  [BrandOutput.AdaptiveIcon]: ["theme", "adaptiveForeground"],
  [BrandOutput.Splash]: ["theme", "splashLight"],
  [BrandOutput.Favicon]: ["favicon", "appIconLight"],
  [BrandOutput.WebManifest]: ["theme", "appIconLight"],
  [BrandOutput.StoreFrame]: ["theme"],
  [BrandOutput.MaskableIcon]: ["theme", "appIconLight", "adaptiveForeground"],
  [BrandOutput.NotificationIcon]: ["theme", "adaptiveForeground"],
  [BrandOutput.EmailLogo]: ["logoLight"],
  [BrandOutput.SocialImage]: ["theme", "logoLight"],
  [BrandOutput.ReadmeBanner]: ["theme", "logoLight"],
  [BrandOutput.DesktopIcon]: ["appIconLight"],
});
