/**
 * Stackra file contract:
 * Purpose: `colorChannelsOf`, a CSS colour's red, green, blue and alpha as numbers from 0 to 1, read by Skia's colour
 *          parser when the app installed `@shopify/react-native-skia` and by a small CSS parser when it did not, so
 *          the chart colours (`useChartPaint`, `alphaOf`, `mixOf`, the sparkline's gradient) never destructure the
 *          `null` that the missing-Skia stand-in returns (STA-3589: "Cannot convert null value to object").
 * Boundary: pure. The fallback reads the forms the theme writes: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`,
 *           `rgb()`/`rgba()` (comma or space separated, numbers or percentages, an optional `/ alpha`), `oklch()`
 *           (through `@stackra/tokens`' `oklchToHex`) and `transparent`. Anything else is opaque black, as a missing
 *           colour draws nothing visible on a chart that has no Skia to draw it anyway. Never throws: a colour Skia
 *           refuses is read by the CSS parser too.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-1791 (lazy optional peers);
 *          STA-3589.
 */
import { oklchToHex } from "@stackra/tokens";

import { isSkiaLoaded } from "#native/skia/is-skia-loaded.function";
import { loadSkia } from "#native/skia/load-skia.function";

/** Red, green, blue and alpha, each 0 to 1. */
type Channels = readonly [red: number, green: number, blue: number, alpha: number];

/** What an unreadable colour becomes: opaque black. */
const BLACK: Channels = [0, 0, 0, 1];

/** `rgb()` or `rgba()` with three channels and an optional alpha, comma or space separated. */
const RGB = /^rgba?\(\s*([^\s,/]+)[\s,]+([^\s,/]+)[\s,]+([^\s,/)]+)\s*(?:[,/]\s*([^\s)]+)\s*)?\)$/i;

/** One `rgb()` channel (0 to 255, or a percentage) as 0 to 1. */
const channelOf = (text: string): number => {
  const figure = Number.parseFloat(text);
  if (!Number.isFinite(figure)) return 0;
  return Math.min(1, Math.max(0, text.endsWith("%") ? figure / 100 : figure / 255));
};

/** An alpha (0 to 1, or a percentage) as 0 to 1; a missing alpha is opaque. */
const alphaOf = (text: string | undefined): number => {
  if (text === undefined) return 1;
  const figure = Number.parseFloat(text);
  if (!Number.isFinite(figure)) return 1;
  return Math.min(1, Math.max(0, text.endsWith("%") ? figure / 100 : figure));
};

/** `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa` as channels, or null when it is not one of those. */
const hexOf = (hex: string): Channels | null => {
  const digits = hex.slice(1);
  if (!/^[\da-f]+$/i.test(digits)) return null;
  const long =
    digits.length === 3 || digits.length === 4
      ? [...digits].map((digit) => digit + digit).join("")
      : digits;
  if (long.length !== 6 && long.length !== 8) return null;
  const byte = (at: number) => Number.parseInt(long.slice(at, at + 2), 16) / 255;
  return [byte(0), byte(2), byte(4), long.length === 8 ? byte(6) : 1];
};

/** The CSS parser used where Skia is absent. */
const parsedOf = (color: string): Channels => {
  const text = color.trim().toLowerCase();
  if (text === "" || text === "transparent") return [0, 0, 0, 0];
  if (text.startsWith("#")) return hexOf(text) ?? BLACK;
  const rgb = RGB.exec(text);
  if (rgb) {
    const [, red = "0", green = "0", blue = "0", alpha] = rgb;
    return [channelOf(red), channelOf(green), channelOf(blue), alphaOf(alpha)];
  }
  if (text.startsWith("oklch(")) {
    try {
      return hexOf(oklchToHex(text)) ?? BLACK;
    } catch {
      return BLACK;
    }
  }
  return BLACK;
};

/**
 * `color` as red, green, blue and alpha, each 0 to 1.
 *
 * @example
 * const [red, green, blue] = colorChannelsOf("#647282"); // safe with or without Skia
 */
export function colorChannelsOf(color: string): Channels {
  if (isSkiaLoaded()) {
    try {
      // oxlint-disable-next-line react/capitalized-calls -- Skia.Color is Skia's colour parser, a namespace method, not a component
      const parsed = loadSkia().Skia.Color(color) as ArrayLike<number> | null | undefined;
      // Skia answers a Float32Array of four; anything else (a bad colour on an odd build) goes to the CSS parser.
      if (parsed && parsed.length >= 3)
        return [parsed[0] ?? 0, parsed[1] ?? 0, parsed[2] ?? 0, parsed[3] ?? 1];
    } catch {
      // A colour Skia refuses is read by the CSS parser below.
    }
  }
  return parsedOf(color);
}
