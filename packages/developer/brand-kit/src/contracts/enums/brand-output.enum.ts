/**
 * Stackra file contract:
 * Purpose: `BrandOutput`, the kinds of file the generator writes from one kit, so `--outputs`, the asset manifest and
 *          Runway's brand step (stackra-13) name the same kinds. The last six (maskable and monochrome web icons, the
 *          Android notification icon, the email logo, the social images, the README banner and the desktop icon
 *          files) came with the app asset kit; a kit run makes them only when `--outputs` names them (`KIT_OUTPUTS`).
 * Boundary: an `Enum.of` value plus the type of the same name, in the leaf entry. Sizes, densities and device frames
 *           of each kind are kit or generator data, never codes here. Codes are snake_case.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: D17, D18, D19, and the app asset kit); ADR 0231 (snake_case codes).
 */
import { Enum } from "@stackra/contracts";

/**
 * Generated file kinds.
 *
 * @example
 * const icons = manifest.files.filter((file) => file.output === BrandOutput.AppIcon);
 */
export const BrandOutput = Enum.of({
  /** Design tokens, generated through `@stackra/tokens`. */
  Tokens: "tokens",
  /** The HeroUI theme CSS. */
  HerouiCss: "heroui_css",
  /** App icons for iOS, Android and desktop. */
  AppIcon: "app_icon",
  /** Android adaptive icon layers. */
  AdaptiveIcon: "adaptive_icon",
  /** Splash screens. */
  Splash: "splash",
  /** Favicons. */
  Favicon: "favicon",
  /** The web app manifest. */
  WebManifest: "web_manifest",
  /** Store-screenshot device frames and captions from `assets/store`. */
  StoreFrame: "store_frame",
  /** The web manifest's maskable icon and its monochrome icon. */
  MaskableIcon: "maskable_icon",
  /** The Android notification icon (white on transparent) and its tint colour. */
  NotificationIcon: "notification_icon",
  /** The email logo, as PNG (mail clients and PDF engines never get SVG). */
  EmailLogo: "email_logo",
  /** The default Open Graph image and the GitHub social preview. */
  SocialImage: "social_image",
  /** The README banner, light and dark. */
  ReadmeBanner: "readme_banner",
  /** The desktop icon files: macOS `.icns`, Windows `.ico` and the Linux PNG set. */
  DesktopIcon: "desktop_icon",
});

/** One of the codes above. */
export type BrandOutput = Enum.Value<typeof BrandOutput>;
