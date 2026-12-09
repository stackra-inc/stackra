/**
 * Stackra file contract:
 * Purpose: the shapes a `Modal` with `size="window"` takes: `window` (centred at its own size), `expanded` (filling the
 *          screen but for a small margin, after `Modal.Expand`) and `sheet` (the full screen, in a viewport narrower
 *          than 1024 px). The web dialog carries the shape as `data-window`.
 * Boundary: the values only; the web `Modal` draws each one. On native the window is always a full-screen page.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811 (the Settings window: its size, Expand, small windows).
 */

/** The shapes of a window modal. */
// shortcut: a frozen tuple until @stackra/contracts ships Enum.of (ADR 0128); the shapes carry no labels.
export const ModalWindowShape = Object.freeze(["window", "expanded", "sheet"] as const);

/** One shape of a window modal. */
export type ModalWindowShape = (typeof ModalWindowShape)[number];
