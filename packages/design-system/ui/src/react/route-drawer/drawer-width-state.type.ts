/**
 * Stackra file contract:
 * Purpose: `DrawerWidthState`, what `useDrawerWidth` hands a drawer: its width now, the width it opens at, whether a
 *          drag is running, and the two ways to change the width (follow the pointer without remembering, or set and
 *          remember it).
 * Boundary: types only; internal to `react/route-drawer`.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); STA-3051.
 */

/** A drawer's width and how to change it. */
export interface DrawerWidthState {
  /** The width to draw now, in pixels, held inside the window's range. */
  readonly width: number;
  /** The width the drawer opens at when nothing is remembered: its size. */
  readonly fallback: number;
  /** True while a drag follows the pointer and nothing is remembered yet. */
  readonly isDragging: boolean;
  /** Follows a drag: draws `width` without remembering it. */
  readonly follow: (width: number) => void;
  /** Sets `width` and remembers it for this kind of drawer (a width equal to the size is forgotten). */
  readonly commit: (width: number) => void;
}
