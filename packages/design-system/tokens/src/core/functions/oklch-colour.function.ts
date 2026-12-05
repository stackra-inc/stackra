/**
 * Stackra file contract:
 * Purpose: `oklchColour(light, dark)`, a theme colour token from its two oklch values. Each hex is derived from its
 *          oklch value (`oklchToHex`), never typed, so the two cannot disagree. The stackra and Strata themes and the
 *          palette blocks they share build every solid colour with it.
 * Boundary: pure; a value `oklchToHex` cannot read throws there.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (Stackra Design System); ADR 0340 (decision 8) and ADR 0537, whose themes use it.
 */
import type { ColorToken } from "#contracts/types/color-token.type";
import { oklchToHex } from "#core/functions/oklch-to-hex.function";

/**
 * The colour token holding `light` and `dark` and the hex each one derives to.
 *
 * @param light - the light scheme's oklch value.
 * @param dark - the dark scheme's oklch value.
 * @example
 * oklchColour("oklch(1 0 0)", "oklch(0 0 0)"); // { light: "oklch(1 0 0)", dark: "oklch(0 0 0)", hexLight, hexDark }
 */
export function oklchColour(light: string, dark: string): ColorToken {
  // The key order (light, dark, hexLight, hexDark) is the one the themes always wrote; the rendered CSS keeps it.
  return { light, dark, hexLight: oklchToHex(light), hexDark: oklchToHex(dark) };
}
