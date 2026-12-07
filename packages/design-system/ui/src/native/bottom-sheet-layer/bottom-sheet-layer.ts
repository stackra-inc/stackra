/**
 * Stackra file contract:
 * Purpose: `BottomSheetLayer`, the one helper every native bottom sheet draws its layer with (STA-3590): `Portal`,
 *          `Overlay` and `Content` stand where HeroUI Native's `BottomSheet.Portal`, `.Overlay` and `.Content` would,
 *          inside HeroUI's `BottomSheet` root, and are exactly those parts when the app installed the optional peer
 *          `@gorhom/bottom-sheet`; without it they are a React Native `Modal` sheet with the same props, so `Drawer`
 *          and `Sheet` render instead of throwing "Element type is invalid … got: undefined". Selects and menus that
 *          ask for a bottom-sheet presentation go through `sheetPresentation` instead.
 * Boundary: internal to the native entry; not exported from the package. HeroUI's root, `Trigger`, `Title`, `Close` and
 *           `useBottomSheet` need no peer and are used as they are.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0165 (HeroUI Native on native); STA-1722 (lazy optional peers);
 *          STA-3590.
 */
import { BottomSheetLayerContent } from "#native/bottom-sheet-layer/bottom-sheet-layer-content";
import { BottomSheetLayerOverlay } from "#native/bottom-sheet-layer/bottom-sheet-layer-overlay";
import { BottomSheetLayerPortal } from "#native/bottom-sheet-layer/bottom-sheet-layer-portal";

/** The parts of a bottom sheet's layer, peer or fallback. */
export const BottomSheetLayer: {
  /** The portal: HeroUI Native's, or a transparent `Modal`. */
  readonly Portal: typeof BottomSheetLayerPortal;
  /** The backdrop: HeroUI Native's, or a plain scrim. */
  readonly Overlay: typeof BottomSheetLayerOverlay;
  /** The panel: HeroUI Native's, or a modal panel at the bottom edge. */
  readonly Content: typeof BottomSheetLayerContent;
} = {
  Portal: BottomSheetLayerPortal,
  Overlay: BottomSheetLayerOverlay,
  Content: BottomSheetLayerContent,
};
