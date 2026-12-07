/**
 * Stackra file contract:
 * Purpose: `PRODUCT_MODULES`, the product packages' native entries this shell registers at start, in root runway
 *          order. The line ships it empty: Runway's mobile job and `stackra dev` overwrite it in their checkout with
 *          one import per package the runway entry lists (`<package>/native`), so a product never edits the shell.
 * Boundary: the list only. Its path is Runway's template-line contract (`MOBILE_DEV_SETTINGS.productModules`); moving
 *           it breaks every build of this line.
 * Runtime: react-native
 * Governing contract: ADR 0439 (decision 2: an app is a runway entry and packages); ADR 0481 (template lines).
 */

/**
 * The product packages' native entries; empty in the released line. Each is a `register(shell)` export or a default
 * export that is one. The element type is written inline, as Runway's mobile job and `stackra dev` write it, so the
 * file they overwrite and this one have the same shape (`ProductModule` names the same type for the shell's code).
 */
export const PRODUCT_MODULES: readonly {
  readonly register?: unknown;
  readonly default?: unknown;
}[] = [];
