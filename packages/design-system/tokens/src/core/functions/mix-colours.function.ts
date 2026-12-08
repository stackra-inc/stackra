/**
 * Stackra file contract:
 * Purpose: `mixColours`, `color-mix(in oklab, one share%, two withShare%)` of two painted colours, evaluated the way
 *          CSS Color 5 does: premultiplied alpha, percentages normalised when they do not sum to 100, the shortfall kept
 *          as alpha. `paintedColour` evaluates HeroUI's derivations with it, and the surface ladder its row tints.
 * Boundary: pure; never throws. Two shares summing to zero or less give `undefined`, as CSS makes the mix invalid.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decision 4: check what is painted); CSS Color 5 (`color-mix`); STA-3748.
 */
import type { PaintedColour } from "#contracts/types/painted-colour.type";
import { oklabToSrgb } from "#core/functions/oklab-to-srgb.function";
import { srgbToOklab } from "#core/functions/srgb-to-oklab.function";

/**
 * The painted colour of `color-mix(in oklab, one share%, two withShare%)`.
 *
 * @param one - the first colour
 * @param share - its percentage, 0 to 100
 * @param two - the second colour
 * @param withShare - its percentage, 0 to 100
 * @returns the mixed sRGB channels and alpha, or undefined when the shares sum to zero or less
 * @example
 * mixColours(white, 50, clear, 50); // white at alpha 0.5
 */
export function mixColours(
  one: PaintedColour,
  share: number,
  two: PaintedColour,
  withShare: number,
): PaintedColour | undefined {
  const sum = share + withShare;
  if (sum <= 0) return undefined;
  const [p, q] = [share / sum, withShare / sum];
  const alpha = p * one.alpha + q * two.alpha;
  const shortfall = Math.min(sum, 100) / 100;
  if (alpha === 0) return { rgb: [0, 0, 0], alpha: 0 } satisfies PaintedColour;
  const [first, second] = [srgbToOklab(one.rgb), srgbToOklab(two.rgb)];
  const lab = first.map(
    (value, axis) => (p * one.alpha * value + q * two.alpha * (second[axis] ?? 0)) / alpha,
  ) as [number, number, number];
  return { rgb: oklabToSrgb(lab), alpha: alpha * shortfall } satisfies PaintedColour;
}
