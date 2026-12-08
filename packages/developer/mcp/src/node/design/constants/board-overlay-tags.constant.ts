/**
 * Stackra file contract:
 * Purpose: `BOARD_OVERLAY_TAGS`, the components that draw above the page and carry their own main action. Only the
 *          root counts (`Drawer`, not `Drawer.Footer`), so two buttons in different parts of one drawer are still in one
 *          overlay. `SidePanel` is left out: its default look is a column beside the page, so a button in it draws with
 *          the page's.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** Overlay component names. */
export const BOARD_OVERLAY_TAGS: ReadonlySet<string> = new Set([
  "Modal",
  "Drawer",
  "Sheet",
  "AlertDialog",
  "Popover",
  "Popconfirm",
  "FloatingPanel",
  "Lightbox",
  "CommandPalette",
  "ExportDialog",
  "ImportDialog",
]);
