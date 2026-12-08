/**
 * Stackra file contract:
 * Purpose: `ROUTE_DRAWER_BREAKPOINTS`, the window widths, in pixels, where a drawer addressed by the URL changes
 *          form: from 1024 (`preview`) a preview may sit beside it, from 900 (`side`) it opens from the inline end,
 *          below that it is a bottom sheet, and below 640 (`phone`) a form fills the screen.
 * Boundary: data only; `drawerLayoutOf` turns a window width into the form.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0060 (right-to-left); STA-3051 (a bottom sheet below 900 px, a form
 *          on the full screen below 640 px).
 */

/** The window widths where a drawer changes form. */
export const ROUTE_DRAWER_BREAKPOINTS = Object.freeze({ preview: 1024, side: 900, phone: 640 });
