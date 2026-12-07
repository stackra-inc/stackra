/**
 * Stackra file contract:
 * Purpose: `BottomSheetLayerContentProps`, the props of `BottomSheetLayer.Content` in `bottom-sheet-layer-content.tsx`:
 *          HeroUI Native's sheet-content props (the `@gorhom/bottom-sheet` ones among them, which the `Modal` fallback
 *          reads only in part) and the ref to the peer's sheet.
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3590.
 */
import type { BottomSheet, BottomSheetContentProps } from "heroui-native";
import type { ComponentRef, Ref } from "react";

/** Props of `BottomSheetLayer.Content`: HeroUI Native's sheet-content props and its ref. */
export type BottomSheetLayerContentProps = BottomSheetContentProps & {
  /** The peer's sheet methods (`snapToIndex` and so on); never set without the peer. */
  readonly ref?: Ref<ComponentRef<typeof BottomSheet.Content>> | undefined;
};
