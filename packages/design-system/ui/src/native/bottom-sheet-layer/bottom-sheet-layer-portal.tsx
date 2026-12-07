/**
 * Stackra file contract:
 * Purpose: `BottomSheetLayer.Portal`, HeroUI Native's `BottomSheet.Portal` where the app installed
 *          `@gorhom/bottom-sheet`, else a React Native `Modal` that shows while the enclosing `BottomSheet` is open
 *          (STA-3590). The modal is see-through so `BottomSheetLayer.Overlay` dims the screen and
 *          `BottomSheetLayer.Content` sits at its bottom edge; it slides up unless Reduce Motion is on, lifts above the
 *          keyboard (padding on iOS, height on Android), and the Android back button closes it only when the sheet
 *          is dismissable.
 * Boundary: lives inside HeroUI Native's `BottomSheet` root (whose state it reads through `useBottomSheet`), which
 *           holds no `@gorhom/bottom-sheet` code. A `Modal` keeps React context, unlike HeroUI's portal, so the drawer
 *           parts inside (`BottomSheet.Title`, `BottomSheet.Close`, the back button) still find the root.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); ADR 0165 (HeroUI Native on native);
 *          WCAG 2.2 SC 2.1.2 and 2.3.3; STA-3590.
 */
import { BottomSheet, useBottomSheet } from "heroui-native";
import type { ReactElement } from "react";
import { KeyboardAvoidingView, Modal, Platform } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { BottomSheetLayerPortalProps } from "#native/bottom-sheet-layer/bottom-sheet-layer-portal.props";
import { isBottomSheetInstalled } from "#native/bottom-sheet-layer/is-bottom-sheet-installed.function";

/** The sheet's portal: HeroUI Native's, or a transparent `Modal` without the bottom-sheet peer. */
export function BottomSheetLayerPortal({
  isDismissable = true,
  children,
  ...portal
}: BottomSheetLayerPortalProps): ReactElement {
  const { isOpen, onOpenChange } = useBottomSheet();
  const isReduced = useReducedMotion();
  if (isBottomSheetInstalled())
    return <BottomSheet.Portal {...portal}>{children}</BottomSheet.Portal>;
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType={isReduced ? "none" : "slide"}
      statusBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
      onRequestClose={() => {
        if (isDismissable) onOpenChange(false);
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1, justifyContent: "flex-end" }}
      >
        {children}
      </KeyboardAvoidingView>
    </Modal>
  );
}
