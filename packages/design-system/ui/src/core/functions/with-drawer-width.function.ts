/**
 * Stackra file contract:
 * Purpose: `withDrawerWidth`, the remembered widths after one kind of drawer was resized or set from the width menu:
 *          its entry set to the new width (pixels, or `"full"`), or dropped when the width is the one the drawer opens
 *          at, so nothing is stored for a drawer the person never changed.
 * Boundary: pure; returns a new object and never changes the one it is given.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3051 (the width is remembered for each kind of drawer); STA-3811 (the
 *          width menu remembers `full` too).
 */

/**
 * `widths` with the entry of `kind` set to `width`, or without it when `width` equals `fallback`.
 *
 * @param widths - the remembered widths by kind.
 * @param kind - the kind of drawer that was resized.
 * @param width - its new width in pixels, or `"full"`.
 * @param fallback - the width it opens at when nothing is remembered.
 * @returns the new remembered widths.
 * @example
 * withDrawerWidth({}, "invoice", 700, 640); // { invoice: 700 }
 * withDrawerWidth({ invoice: 700 }, "invoice", 640, 640); // {}
 */
export function withDrawerWidth(
  widths: Readonly<Record<string, number | "full">>,
  kind: string,
  width: number | "full",
  fallback: number | "full",
): Readonly<Record<string, number | "full">> {
  const others = Object.fromEntries(Object.entries(widths).filter(([name]) => name !== kind));
  return width === fallback ? others : { ...others, [kind]: width };
}
