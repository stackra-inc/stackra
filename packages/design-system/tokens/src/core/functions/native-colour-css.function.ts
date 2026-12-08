/**
 * Stackra file contract:
 * Purpose: `nativeColourCss`, a painted name as the native stylesheet can write it in one scheme: a colour role or a
 *          palette entry is `var(--<name>)` (both are written in the native `@variant` blocks), a `layout.regions` name
 *          is its role (native writes no regions), and a colour HeroUI derives (`success-soft`, `default-soft`, the soft
 *          foregrounds) is its `color-mix(in oklab, …)` of the theme's own roles for that scheme, as `paintedColour`
 *          measures it, so the native value is the web's.
 * Boundary: pure; a name nothing defines is written as `var(--<name>)`, and a region or derivation that loops ends there.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0165 (HeroUI Native and Uniwind); STA-3748.
 */
import type { ColorToken } from "#contracts/types/color-token.type";
import type { Theme } from "#contracts/types/theme.type";
import { HEROUI_DERIVED_COLOURS } from "#core/constants/heroui-derived-colours.constant";
import { colourRefCss } from "#core/functions/colour-ref-css.function";

/**
 * The native CSS value of the painted colour `name` in `mode`.
 *
 * @param theme - the theme being rendered
 * @param name - a role, palette entry, region or HeroUI derived colour
 * @param mode - the colour scheme
 * @param seen - names already being resolved, so a loop ends
 * @returns the value to write
 * @example
 * nativeColourCss(STACKRA_THEME, "success-soft", "light"); // "color-mix(in oklab, var(--success) 15%, transparent 85%)"
 */
export function nativeColourCss(
  theme: Theme,
  name: string,
  mode: "light" | "dark",
  seen: ReadonlySet<string> = new Set(),
): string {
  if (seen.has(name)) return `var(--${name})`;
  const within = new Set([...seen, name]);
  const defined =
    name in theme.palette || name in (theme.colors as Readonly<Record<string, ColorToken>>);
  if (defined) return `var(--${name})`;
  const region = theme.layout.regions[name];
  if (region !== undefined) return nativeColourCss(theme, region, mode, within);
  const derived = HEROUI_DERIVED_COLOURS[name]?.[mode];
  if (derived === undefined) return `var(--${name})`;
  return colourRefCss({ ...derived, withShare: derived.withShare ?? 100 - derived.share }, (part) =>
    nativeColourCss(theme, part, mode, within),
  );
}
