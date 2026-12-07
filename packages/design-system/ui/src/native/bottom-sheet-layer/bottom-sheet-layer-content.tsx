/**
 * Stackra file contract:
 * Purpose: `BottomSheetLayer.Content`, HeroUI Native's `BottomSheet.Content` (a `@gorhom/bottom-sheet` panel) where the
 *          app installed that peer, else a panel at the bottom of the fallback `Modal` (STA-3590): HeroUI's sheet
 *          surface (`bottom-sheet__content-background`), the caller's `className` and `backgroundClassName` (the
 *          drawer's inset margin and rounding), lifted `bottomInset` clear of the home bar when `detached`, else padded
 *          by the bottom safe area; as tall as the first snap point when `snapPoints` are given, else its content (at
 *          most 90% of the screen).
 * Boundary: the fallback is a modal dialog to assistive technology as HeroUI's content primitive is (`role="dialog"`,
 *           `aria-modal`, labelled by the root's `BottomSheet.Title`; React Native has no `aria-describedby`),
 *           plus `accessibilityViewIsModal` so VoiceOver stays inside, and `accessibilityLabel` when given. It does
 *           not drag: snapping, pan-to-close and the handle are the peer's, and `ref` (the peer's sheet methods) is
 *           not attached, so a caller reads it with `?.`.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); ADR 0165 (HeroUI Native on native);
 *          WCAG 2.2 SC 1.3.1, 2.4.3 and 4.1.2; STA-3590.
 */
import { BottomSheet, useBottomSheet, type BottomSheetContentProps } from "heroui-native";
import type { ReactElement } from "react";
import { View, type DimensionValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { BottomSheetLayerContentProps } from "#native/bottom-sheet-layer/bottom-sheet-layer-content.props";
import { isBottomSheetInstalled } from "#native/bottom-sheet-layer/is-bottom-sheet-installed.function";

/** The space the fallback leaves inside the panel, in points: HeroUI's sheet padding (`p-5`). */
const PADDING = 20;

/** The first snap point as a height, when the caller gave a plain list of them. */
const firstSnapOf = (
  snapPoints: BottomSheetContentProps["snapPoints"],
): DimensionValue | undefined => {
  if (!Array.isArray(snapPoints)) return undefined;
  const [first] = snapPoints as readonly (number | string)[];
  return first as DimensionValue | undefined;
};

/** The sheet's panel: HeroUI Native's, or a modal panel at the bottom edge without the bottom-sheet peer. */
export function BottomSheetLayerContent(props: BottomSheetLayerContentProps): ReactElement {
  const insets = useSafeAreaInsets();
  const { nativeID } = useBottomSheet();
  if (isBottomSheetInstalled()) return <BottomSheet.Content {...props} />;
  const {
    children,
    detached = false,
    bottomInset = 0,
    className,
    backgroundClassName,
    snapPoints,
    accessibilityLabel,
  } = props;
  const height = firstSnapOf(snapPoints);
  return (
    <View
      role="dialog"
      aria-modal
      aria-labelledby={`${nativeID}_label`}
      accessibilityViewIsModal
      {...(accessibilityLabel ? { accessibilityLabel } : {})}
      className={[
        "bottom-sheet__content-background overflow-hidden",
        backgroundClassName,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        marginBottom: detached ? bottomInset : 0,
        ...(height === undefined ? { maxHeight: "90%" as DimensionValue } : { height }),
      }}
    >
      <View
        style={{
          flexShrink: 1,
          ...(height === undefined ? {} : { flexGrow: 1 }),
          padding: PADDING,
          paddingBottom: PADDING + (detached ? 0 : insets.bottom),
        }}
      >
        {children}
      </View>
    </View>
  );
}
