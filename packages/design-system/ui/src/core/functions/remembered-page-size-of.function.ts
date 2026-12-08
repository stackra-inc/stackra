/**
 * Stackra file contract:
 * Purpose: `rememberedPageSizeOf()`, the page size a stored text names, when it is one the list offers.
 * Boundary: pure; anything else (no text, a number the list does not offer, a fraction, words) reads as nothing, so a
 *           stale or tampered value never reaches the engine.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08).
 */
import { PAGE_SIZES } from "#core/constants/page-sizes.constant";

/**
 * The remembered page size.
 *
 * @param text - the stored text, or null when nothing is stored
 * @param sizes - the sizes the list offers; defaults to `PAGE_SIZES`
 * @returns the size, or undefined when the text names none of `sizes`
 * @example
 * rememberedPageSizeOf("50"); // 50
 * rememberedPageSizeOf("25"); // undefined
 */
export function rememberedPageSizeOf(
  text: string | null | undefined,
  sizes: readonly number[] = PAGE_SIZES,
): number | undefined {
  if (typeof text !== "string" || !/^\d+$/.test(text)) return undefined;
  const size = Number(text);
  return sizes.includes(size) ? size : undefined;
}
