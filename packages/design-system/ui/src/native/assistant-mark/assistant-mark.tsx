/**
 * Stackra file contract:
 * Purpose: the native `AssistantMark`: Stackra's neutral AI mark, a rounded tile with a four-point spark, drawn with
 *          react-native-svg in the theme's `--color-assistant-mark` and `--color-assistant-mark-glyph`. Working, the
 *          spark pulses; error, it flattens to a bar. A product's own mark (the mark's `mark`, else the nearest
 *          `AssistantIdentityProvider`'s) is drawn instead, in the same square, named or hidden the same way.
 * Boundary: a mark only; it never mirrors in right-to-left (a logo keeps its shape): the square keeps Yoga's
 *           left-to-right direction. The pulse stops under reduced motion.
 * Runtime: react-native
 * Governing contract: ADR 0507 (decision 4, as amended by STA-3880: Stackra's mark is neutral, a product passes its
 *                     own); WCAG 2.2 SC 1.1.1, 2.3.3.
 */
import { useEffect, type ReactElement } from "react";
import { View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useCSSVariable } from "uniwind";

import { useAssistantMark } from "#react/hooks/use-assistant-mark";
import type { AssistantMarkProps } from "#native/assistant-mark/assistant-mark.props";

/** The rounded tile (48 units). */
const TILE =
  "M14 4H34A10 10 0 0 1 44 14V34A10 10 0 0 1 34 44H14A10 10 0 0 1 4 34V14A10 10 0 0 1 14 4Z";
/** The four-point spark. */
const SPARK =
  "M24 11C25.2 19.2 28.8 22.8 37 24C28.8 25.2 25.2 28.8 24 37C22.8 28.8 19.2 25.2 11 24C19.2 22.8 22.8 19.2 24 11Z";
/** The error glyph: a flat bar, no motion. */
const FLAT = "M14 22.5H34V25.5H14Z";

/** One leg of the spark's pulse: half a 1400ms loop, alternating. */
// oxlint-disable-next-line stackra/no-literal-duration -- reason: half of the mark's 1400ms pulse loop, not a theme step
const PULSE_MS = 700;
/** The spark's faintest opacity in the pulse. */
const FAINT = 0.45;

/** Draws the neutral AI mark, whose spark pulses while the assistant works and flattens on an error, or the product's own mark. */
export function AssistantMark({
  label,
  mark,
  status: given,
  size,
  className,
}: AssistantMarkProps): ReactElement {
  const { side, status, productMark } = useAssistantMark({ mark, size, status: given });
  const [tile, ink] = useCSSVariable(["--color-assistant-mark", "--color-assistant-mark-glyph"]);
  const isReduced = useReducedMotion();
  const isPulsing = status === "working" && !isReduced && productMark === undefined;
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!isPulsing) return;
    opacity.set(1);
    opacity.set(
      withRepeat(
        withTiming(FAINT, { duration: PULSE_MS, easing: Easing.inOut(Easing.cubic) }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(opacity);
  }, [isPulsing, opacity]);
  const glyphStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const box = { width: side, height: side };
  return (
    <View
      testID="assistant-mark"
      style={{ ...box, direction: "ltr" }}
      {...(className === undefined ? {} : { className })}
      {...(label
        ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label }
        : {
            accessibilityElementsHidden: true,
            importantForAccessibility: "no-hide-descendants" as const,
          })}
    >
      {productMark ?? (
        <>
          <Svg width={side} height={side} viewBox="0 0 48 48">
            <Path fill={String(tile ?? "")} d={TILE} />
          </Svg>
          <Animated.View
            style={[{ position: "absolute", top: 0, left: 0 }, box, isPulsing ? glyphStyle : null]}
          >
            <Svg width={side} height={side} viewBox="0 0 48 48">
              <Path fill={String(ink ?? "")} d={status === "error" ? FLAT : SPARK} />
            </Svg>
          </Animated.View>
        </>
      )}
    </View>
  );
}
