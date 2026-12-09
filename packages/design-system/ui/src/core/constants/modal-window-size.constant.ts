/**
 * Stackra file contract:
 * Purpose: `MODAL_WINDOW_SIZE`, the size of a `Modal` with `size="window"` as CSS lengths: 80 % of the viewport's width
 *          held between 960 and 1200 px (`width`), and 86 % of its height held between 640 and 860 px (`height`). That
 *          is about 1152 × 774 in a 1440 × 900 viewport and 1200 × 860 in a 1920 × 1080 one.
 * Boundary: data only; the web `Modal` hands them to the dialog as the `--modal-window-width` and
 *           `--modal-window-height` variables, and the dialog never grows past the screen less its margin. Below a
 *           1024 px viewport (`BREAKPOINT_WIDTHS.lg`) the window is a full-screen sheet instead.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811 (the Settings window: centred, larger than a dialog, never the
 *          whole screen).
 */

/** The window's width and height. */
export const MODAL_WINDOW_SIZE = Object.freeze({
  width: "clamp(960px, 80vw, 1200px)",
  height: "clamp(640px, 86vh, 860px)",
});
