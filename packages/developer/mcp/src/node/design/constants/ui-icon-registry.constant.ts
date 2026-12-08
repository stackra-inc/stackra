/**
 * Stackra file contract:
 * Purpose: `UI_ICON_REGISTRY`, the file the board check reads the default icon names from: the web `UI_ICONS` registry
 *          of the installed `@stackra/ui`, found in the project's `node_modules` or the nearest one above it.
 * Boundary: data only.
 * Runtime: node
 * Governing contract: STA-3660.
 */

/** The web icon registry, from a project folder. */
export const UI_ICON_REGISTRY = "node_modules/@stackra/ui/src/react/icon/ui-icons.constant.ts";
