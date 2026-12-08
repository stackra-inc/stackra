/**
 * Stackra file contract:
 * Purpose: `refPaintedColour`, the colour a surface-ladder or feedback-family reference paints in one scheme: a name is
 *          a region's role (followed) or what `paintedColour` paints for it, and a mix is evaluated with `mixColours`,
 *          so the ladder's tints are measured as the browser paints them.
 * Boundary: pure; a name nothing paints, or a region loop, gives `undefined`, never an exception.
 * Runtime: isomorphic
 * Governing contract: ADR 0340 (decision 4: check what is painted); STA-3748.
 */
import type { PaintedColour } from "#contracts/types/painted-colour.type";
import type { Theme } from "#contracts/types/theme.type";
import type { ThemeColourRef } from "#contracts/types/theme-colour-ref.type";
import { mixColours } from "#core/functions/mix-colours.function";
import { paintedColour } from "#core/functions/painted-colour.function";

/** A painted name, following `layout.regions` to the role it names; `seen` ends a region loop. */
function named(
  theme: Theme,
  name: string,
  mode: "light" | "dark",
  seen: ReadonlySet<string>,
): PaintedColour | undefined {
  const region = theme.layout.regions[name];
  if (region === undefined) return paintedColour(theme, name, mode);
  if (seen.has(name)) return undefined;
  return named(theme, region, mode, new Set([...seen, name]));
}

/**
 * The colour `ref` paints in `mode`.
 *
 * @param theme - the theme whose stylesheet is loaded
 * @param ref - a painted name (a role, palette entry, region or HeroUI derived colour) or a mix of two
 * @param mode - the colour scheme
 * @returns the painted sRGB channels and alpha, or undefined when nothing paints it
 * @example
 * refPaintedColour(STACKRA_THEME, "selection", "light"); // the accent's soft tone
 */
export function refPaintedColour(
  theme: Theme,
  ref: ThemeColourRef,
  mode: "light" | "dark",
): PaintedColour | undefined {
  if (typeof ref === "string") return named(theme, ref, mode, new Set());
  const one = named(theme, ref.from, mode, new Set());
  const two = named(theme, ref.with, mode, new Set());
  if (!one || !two) return undefined;
  return mixColours(one, ref.share, two, ref.withShare ?? 100 - ref.share);
}
