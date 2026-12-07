/**
 * Stackra file contract:
 * Purpose: `BottomSheetLayer.Overlay`, HeroUI Native's `BottomSheet.Overlay` where the app installed
 *          `@gorhom/bottom-sheet`, else a full-screen press target in HeroUI's own overlay look
 *          (`bottom-sheet__overlay`: the `--color-backdrop` scrim) that closes the sheet when `isCloseOnPress`
 *          (STA-3590). A `className` (the Sheet's `bg-transparent`) replaces the scrim's colour.
 * Boundary: the fallback is hidden from screen readers, as the scrim is decoration: the sheet's own Close button is the
 *           way out. The `blur` variant has no blur without the peer's portal and draws the plain scrim.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); ADR 0165 (HeroUI Native on native);
 *          STA-3590.
 */
import { BottomSheet, useBottomSheet, type BottomSheetOverlayProps } from "heroui-native";
import type { ReactElement } from "react";
import { Pressable } from "react-native";

import { isBottomSheetInstalled } from "#native/bottom-sheet-layer/is-bottom-sheet-installed.function";

/** The sheet's backdrop: HeroUI Native's, or a plain scrim without the bottom-sheet peer. */
export function BottomSheetLayerOverlay(props: BottomSheetOverlayProps): ReactElement {
  const { onOpenChange } = useBottomSheet();
  if (isBottomSheetInstalled()) return <BottomSheet.Overlay {...props} />;
  const { isCloseOnPress = true, className } = props;
  return (
    <Pressable
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={["bottom-sheet__overlay", className].filter(Boolean).join(" ")}
      onPress={() => {
        if (isCloseOnPress) onOpenChange(false);
      }}
    />
  );
}
