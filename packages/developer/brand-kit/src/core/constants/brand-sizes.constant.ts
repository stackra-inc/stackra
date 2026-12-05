/**
 * Stackra file contract:
 * Purpose: `BRAND_SIZES`, the pixel sizes and output paths of every raster the generator writes: app icons per
 *          platform, the Android adaptive layers, splash images, favicons and web-manifest icons; and, from the app
 *          asset kit, the maskable and monochrome web icons, the notification icon, the email logos, the social
 *          images, the README banners and the desktop icon files.
 * Boundary: data only; paths are relative to the output folder. A platform that adds a size changes this table, not a
 *           generator.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: D17, D18; the app asset kit, decision D10).
 */

/** One raster: where it goes and how wide it is. */
interface Raster {
  readonly path: string;
  readonly size: number;
}

/** Raster sizes per output kind. */
export const BRAND_SIZES = Object.freeze({
  /** Light app icons: iOS takes one 1024 icon, Android the five legacy mipmap densities, desktop three sizes. */
  appIcon: [
    { path: "icons/ios/app-icon-1024.png", size: 1024 },
    { path: "icons/android/mipmap-mdpi/ic_launcher.png", size: 48 },
    { path: "icons/android/mipmap-hdpi/ic_launcher.png", size: 72 },
    { path: "icons/android/mipmap-xhdpi/ic_launcher.png", size: 96 },
    { path: "icons/android/mipmap-xxhdpi/ic_launcher.png", size: 144 },
    { path: "icons/android/mipmap-xxxhdpi/ic_launcher.png", size: 192 },
    // Google Play's store icon: 512 x 512, 32-bit PNG; Play rounds the corners itself.
    { path: "icons/android/play-store-512.png", size: 512 },
    { path: "icons/desktop/icon-256.png", size: 256 },
    { path: "icons/desktop/icon-512.png", size: 512 },
    { path: "icons/desktop/icon-1024.png", size: 1024 },
  ] satisfies readonly Raster[],
  /** The iOS dark-appearance icon, from the dark source when the kit has one. */
  appIconDark: [
    { path: "icons/ios/app-icon-dark-1024.png", size: 1024 },
  ] satisfies readonly Raster[],
  /** Adaptive layers at xxxhdpi (108 dp x 4). */
  adaptive: {
    foreground: "icons/android/adaptive/foreground.png",
    monochrome: "icons/android/adaptive/monochrome.png",
    size: 432,
  },
  /** Splash images (Expo draws them centred on the background colour). */
  splash: { light: "splash/splash-light.png", dark: "splash/splash-dark.png", size: 1024 },
  /** Favicon PNGs packed into `favicon.ico`, and the Apple touch icon. */
  favicon: { ico: [16, 32, 48], appleTouch: { path: "favicon/apple-touch-icon.png", size: 180 } },
  /** Web-manifest icons. */
  web: [
    { path: "web/icon-192.png", size: 192 },
    { path: "web/icon-512.png", size: 512 },
  ] satisfies readonly Raster[],
  /** The manifest's maskable icon and its monochrome icon (web.dev gives no size; 512 matches the `any` icon). */
  maskable: {
    maskable: "web/icon-maskable-512.png",
    monochrome: "web/icon-monochrome-512.png",
    size: 512,
  },
  /** Android's notification icon: 96 x 96, white on transparent (Expo's notifications plugin), and its tint. */
  notification: {
    path: "icons/android/notification/notification-icon-96.png",
    settings: "icons/android/notification/notification-icon.json",
    size: 96,
  },
  /** Email logos by width (the tenant branding `email` variant is 400 wide; 800 serves high-density screens). */
  email: [
    { path: "email/logo-400.png", size: 400 },
    { path: "email/logo-800.png", size: 800 },
  ] satisfies readonly Raster[],
  /** Social images: the Open Graph default (1200 x 630, Meta) and the GitHub social preview (1280 x 640). */
  social: [
    { path: "social/og-image-1200x630.png", width: 1200, height: 630 },
    { path: "social/social-preview-1280x640.png", width: 1280, height: 640 },
  ],
  /** README banners, light and dark (the template's banner size). */
  banner: {
    light: "banner/readme-banner-light.png",
    dark: "banner/readme-banner-dark.png",
    width: 2560,
    height: 640,
  },
  /** Desktop icon files: macOS `.icns` (PNG elements by OSType), Windows `.ico` and the Linux PNG set. */
  desktop: {
    icns: "icons/desktop/icon.icns",
    // The PNG element types macOS 10.8+ reads inside an .app (icp4 to icp6 do not display there, so none is used).
    icnsElements: [
      { type: "ic11", size: 32 },
      { type: "ic12", size: 64 },
      { type: "ic07", size: 128 },
      { type: "ic13", size: 256 },
      { type: "ic08", size: 256 },
      { type: "ic14", size: 512 },
      { type: "ic09", size: 512 },
      { type: "ic10", size: 1024 },
    ],
    ico: "icons/desktop/icon.ico",
    // Windows picks an exact size, else scales the next one down: 16, 24, 32, 48 and 256 at least (Microsoft).
    icoSizes: [16, 24, 32, 48, 64, 128, 256],
    linux: "icons/desktop/linux",
    // freedesktop hicolor: at least 48; electron-builder's set.
    linuxSizes: [16, 32, 48, 64, 128, 256, 512],
  },
});
