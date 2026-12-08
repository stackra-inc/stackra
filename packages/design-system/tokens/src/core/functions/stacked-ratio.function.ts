/**
 * Stackra file contract:
 * Purpose: `stackedRatio`, the WCAG 2 contrast of a colour drawn on a stack of grounds, each painted over the one
 *          below it (a soft fill on a surface on the page ground), the way the browser composites them: the bottom must
 *          be opaque, every layer above it is composited in turn, then the colour on top.
 * Boundary: pure; any colour nothing paints, or a translucent bottom, gives `undefined`, never an exception.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decision 4: check what is painted); WCAG 2.2 SC 1.4.3 and 1.4.11; STA-3748.
 */
import type { PaintedColour } from "#contracts/types/painted-colour.type";
import type { Theme } from "#contracts/types/theme.type";
import type { ThemeColourRef } from "#contracts/types/theme-colour-ref.type";
import { compositeColour } from "#core/functions/composite-colour.function";
import { contrastRatio } from "#core/functions/contrast-ratio.function";
import { refPaintedColour } from "#core/functions/ref-painted-colour.function";

/** Opaque black, under the finished colour, which is opaque itself: `compositeColour` then only writes its hex. */
const BLACK: PaintedColour = { rgb: [0, 0, 0], alpha: 1 };

/** `layers` (top first) painted over each other, as an opaque hex, or undefined. */
function painted(theme: Theme, layers: readonly ThemeColourRef[], mode: "light" | "dark") {
  // Front to back: each layer shows in the share the layers above it leave, so the opaque bottom takes the rest.
  const rgb: [number, number, number] = [0, 0, 0];
  let left = 1;
  for (const ref of layers) {
    const colour = refPaintedColour(theme, ref, mode);
    if (!colour) return undefined;
    const share = left * colour.alpha;
    const [red, green, blue] = colour.rgb;
    rgb[0] += share * red;
    rgb[1] += share * green;
    rgb[2] += share * blue;
    left *= 1 - colour.alpha;
  }
  return compositeColour({ rgb, alpha: 1 }, BLACK);
}

/**
 * The contrast of `fg` on `on`, a stack of grounds listed top first and ending with the page ground.
 *
 * @param theme - the theme whose stylesheet is loaded
 * @param fg - the colour drawn on top: text, a mark, an edge or a tint
 * @param on - the grounds under it, top first; the last must be opaque
 * @param mode - the colour scheme
 * @returns the ratio (1 to 21), or undefined when a colour is missing or the bottom is translucent
 * @example
 * stackedRatio(STACKRA_THEME, "muted", ["selection", "surface", "background"], "light"); // about 5.26
 */
export function stackedRatio(
  theme: Theme,
  fg: ThemeColourRef,
  on: readonly ThemeColourRef[],
  mode: "light" | "dark",
): number | undefined {
  const bottom = on.at(-1);
  const bottomColour = bottom === undefined ? undefined : refPaintedColour(theme, bottom, mode);
  if (!bottomColour || bottomColour.alpha < 0.999) return undefined;
  const ground = painted(theme, on, mode);
  const ink = painted(theme, [fg, ...on], mode);
  return ground === undefined || ink === undefined ? undefined : contrastRatio(ink, ground);
}
