/**
 * Stackra file contract:
 * Purpose: `BUNDLED_NATIVE_MODULES`, the native modules a package brings into an app's binary as its own dependencies,
 *          so autolinking links them although the app's `package.json` never names them. The `expo` package depends on
 *          `expo-file-system` (with `expo-asset`, `expo-constants`, `expo-font` and `expo-keep-awake`), so every Expo app
 *          links the photo library API `expo-file-system` reads `ph://` assets through, and Apple refuses its upload
 *          without `NSPhotoLibraryUsageDescription` (ITMS-90683) even when nothing in the app's own dependencies says
 *          so: the case behind STA-3692. `linkedNativeModules` reads this table, so `checkPurposeStrings` sees the
 *          modules the binary really carries and not only the ones the template lists.
 * Boundary: data only. Only bundled modules that `LINKED_PURPOSE_STRINGS` cares about need a row; add one when a
 *           package's own dependencies bring in a module that links a protected API (`npm view <package>
 *           dependencies` lists them). The rows hold for Expo SDK 57 (`expo` 57.0.x).
 * Runtime: node
 * Governing contract: ADR 0439 (one mobile template, capabilities removed at build time); STA-3692.
 */

/** Package (npm name) to the native modules its own dependencies bring into the binary. */
export const BUNDLED_NATIVE_MODULES: Readonly<Record<string, readonly string[]>> = {
  // `expo` depends on `expo-file-system`, which links the photo library API (ITMS-90683, STA-3692).
  expo: ["expo-file-system"],
};
