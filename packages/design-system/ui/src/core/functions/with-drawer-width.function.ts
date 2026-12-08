/**
 * Stackra file contract:
 * Purpose: `withDrawerWidth`, the remembered widths after one kind of drawer was resized: its entry set to the new
 *          width, or dropped when the width is the size the drawer opens at, so nothing is stored for a drawer the
 *          person never changed.
 * Boundary: pure; returns a new object and never changes the one it is given.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (the width is remembered for each kind of drawer).
 */

/**
 * `widths` with the entry of `kind` set to `width`, or without it when `width` equals `fallback`.
 *
 * @param widths - the remembered widths by kind.
 * @param kind - the kind of drawer that was resized.
 * @param width - its new width in pixels.
 * @param fallback - the width it opens at when nothing is remembered.
 * @returns the new remembered widths.
 * @example
 * withDrawerWidth({}, "invoice", 700, 560); // { invoice: 700 }
 * withDrawerWidth({ invoice: 700 }, "invoice", 560, 560); // {}
 */
export function withDrawerWidth(
  widths: Readonly<Record<string, number>>,
  kind: string,
  width: number,
  fallback: number,
): Readonly<Record<string, number>> {
  const others = Object.fromEntries(Object.entries(widths).filter(([name]) => name !== kind));
  return width === fallback ? others : { ...others, [kind]: width };
}
