/**
 * Stackra file contract:
 * Purpose: `isBottomSheetInstalled()`, whether the app installed `@gorhom/bottom-sheet`, the optional peer that HeroUI
 *          Native's `BottomSheet.Content` (and every `presentation="bottom-sheet"`) draws with. Without it that part is
 *          `undefined` and React throws "Element type is invalid … got: undefined" (STA-3590), so `BottomSheetLayer`
 *          and `sheetPresentation` ask here and fall back to a React Native `Modal` sheet or a peer-free presentation.
 * Boundary: required once on first call and cached, never imported, so Metro bundles the peer only when the app has it
 *           (tsdown keeps this literal `require`: `optionalRequires` in tsdown.config.ts). It is HeroUI Native's
 *           optional peer and this package declares it the same way (an optional peer in package.json, a dev
 *           dependency for the package's own tests, like every other optional peer here), so knip and turbo
 *           boundaries see a listed package. Never throws. The answer never changes for the life of the app, so a
 *           component may branch on it around hooks.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); ADR 0165 (HeroUI Native on native);
 *          STA-1722 (lazy optional peers); STA-3590.
 */

let installed: boolean | undefined;

/** True when `@gorhom/bottom-sheet` resolves in the app. */
export function isBottomSheetInstalled(): boolean {
  if (installed === undefined) {
    try {
      installed = Boolean(
        // oxlint-disable-next-line typescript/no-require-imports -- an optional peer, required on first use so an app without it still runs
        require("@gorhom/bottom-sheet"),
      );
    } catch {
      installed = false;
    }
  }
  return installed;
}
