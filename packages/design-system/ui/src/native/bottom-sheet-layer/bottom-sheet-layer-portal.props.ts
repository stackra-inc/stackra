/**
 * Stackra file contract:
 * Purpose: `BottomSheetLayerPortalProps`, the props of `BottomSheetLayer.Portal` in `bottom-sheet-layer-portal.tsx`:
 *          HeroUI Native's portal props, and whether the Android back button may close the `Modal` fallback.
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3590.
 */
import type { BottomSheetPortalProps } from "heroui-native";

/** Props of `BottomSheetLayer.Portal`: HeroUI Native's portal props and whether the back button may close it. */
export type BottomSheetLayerPortalProps = BottomSheetPortalProps & {
  /** False keeps the fallback sheet open on the Android back button. Defaults to true. */
  readonly isDismissable?: boolean | undefined;
};
