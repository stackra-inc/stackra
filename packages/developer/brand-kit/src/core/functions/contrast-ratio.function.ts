/**
 * Stackra file contract:
 * Purpose: `contrastRatio(one, two)`, the WCAG 2 contrast ratio of two `#RRGGBB` colours (1 to 21), so `brand.yaml`
 *          can refuse a mark colour too close to its background.
 * Boundary: pure; sRGB relative luminance as WCAG 2.2 defines it.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit); WCAG 2.2 success criterion 1.4.11.
 */

/** The relative luminance of one `#RRGGBB` colour. */
function luminance(hex: string): number {
  const channel = (at: number) => {
    const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    // The sRGB transfer curve: a linear toe below 0.04045, a 2.4 power above it.
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/**
 * The contrast ratio of two colours, from 1 (equal) to 21 (black on white).
 *
 * @example
 * contrastRatio("#000000", "#FFFFFF"); // 21
 */
export function contrastRatio(one: string, two: string): number {
  const [a, b] = [luminance(one), luminance(two)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
