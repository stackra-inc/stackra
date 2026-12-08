/**
 * Stackra file contract:
 * Purpose: `DrawerWidthState`, what `useDrawerWidth` hands a drawer: its width now (pixels, or `null` when full), the
 *          width it opens at, whether a drag is running, and the two ways to change the width (follow the pointer
 *          without remembering, or set and remember it, as the resize edge and the width menu do).
 * Boundary: types only; internal to `react/route-drawer`.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051; STA-3811 (the width menu).
 */

/** A drawer's width and how to change it. */
export interface DrawerWidthState {
  /** The width to draw now, in pixels, held inside the window's range; `null` when the drawer is full. */
  readonly width: number | null;
  /** The width the drawer opens at when nothing is remembered: its step's pixels, or `"full"`. */
  readonly fallback: number | "full";
  /** True while a drag follows the pointer and nothing is remembered yet. */
  readonly isDragging: boolean;
  /** Follows a drag: draws `width` without remembering it. */
  readonly follow: (width: number) => void;
  /** Sets `width` (pixels, or `"full"`) and remembers it for this kind of drawer; the width it opens at is forgotten. */
  readonly commit: (width: number | "full") => void;
}
