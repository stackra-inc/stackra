/**
 * Stackra file contract:
 * Purpose: `AdaptiveAsides`, what `adaptiveAsidesOf` answers: whether the side panel is open or folded to the rail,
 *          whether the right panel is open or its strip, which of them were folded to make room (each shows the
 *          "Folded to make room" note, with Keep open), and the main area's width that results.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0317; STA-3811 (the adaptive asides).
 */

/** How the asides are laid out for one window, drawer and set of choices. */
export interface AdaptiveAsides {
  /** The side panel: `open`, or `folded` to the rail. */
  readonly sidePanel: "open" | "folded";
  /** The right panel: `open`, `strip` (its narrow strip of tab icons), or `none` in an app without one. */
  readonly rightPanel: "open" | "strip" | "none";
  /** The asides the layout folded although the person left them open, in the order they gave way. */
  readonly foldedToMakeRoom: readonly ("side-panel" | "right-panel")[];
  /** True when an aside was folded to make room, so the note shows beside it. */
  readonly isNoteShown: boolean;
  /** The main area's width in pixels, between the rail and the right panel (or its strip). */
  readonly mainWidth: number;
}
