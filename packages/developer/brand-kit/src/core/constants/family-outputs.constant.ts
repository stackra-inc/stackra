/**
 * Stackra file contract:
 * Purpose: `FAMILY_OUTPUTS`, the output kinds an app run renders for each slot family `brand.yaml` `targets` names, so
 *          a services-only app (`repository`, `email`) renders three slots and a full app every family's.
 * Boundary: data only. Every derived slot of `ASSET_SLOTS` names an output listed under its family (a test keeps it
 *           so).
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D7).
 */
import { AssetFamily } from "#contracts/enums/asset-family.enum";
import { BrandOutput } from "#contracts/enums/brand-output.enum";

/** Output kinds per family. */
export const FAMILY_OUTPUTS: Readonly<Record<AssetFamily, readonly BrandOutput[]>> = Object.freeze({
  [AssetFamily.Repository]: [BrandOutput.ReadmeBanner, BrandOutput.SocialImage],
  [AssetFamily.Email]: [BrandOutput.EmailLogo],
  [AssetFamily.Web]: [
    BrandOutput.Favicon,
    BrandOutput.WebManifest,
    BrandOutput.MaskableIcon,
    BrandOutput.SocialImage,
  ],
  [AssetFamily.Mobile]: [
    BrandOutput.AppIcon,
    BrandOutput.AdaptiveIcon,
    BrandOutput.Splash,
    BrandOutput.NotificationIcon,
  ],
  [AssetFamily.Desktop]: [BrandOutput.AppIcon, BrandOutput.DesktopIcon],
});
