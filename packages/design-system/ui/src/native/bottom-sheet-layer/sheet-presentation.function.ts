/**
 * Stackra file contract:
 * Purpose: `sheetPresentation(fallback)`, the presentation a HeroUI Native Select or Menu that asks for a bottom sheet
 *          gets: `"bottom-sheet"` when the app installed `@gorhom/bottom-sheet`, else `fallback` (a Select's `dialog`, a
 *          Menu's `popover`), which need no peer. Without it the sheet presentation renders an undefined element
 *          (STA-3590). The Select, Menu, ComboBox, ModelPicker (and through Select, MoneyField) all ask here.
 * Boundary: pure over `isBottomSheetInstalled()`; the root and the content of one Select or Menu must be given the same
 *           answer, which they are, since it never changes for the life of the app.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (one declaration per file); STA-3590.
 */
import { isBottomSheetInstalled } from "#native/bottom-sheet-layer/is-bottom-sheet-installed.function";

/**
 * `"bottom-sheet"`, or `fallback` where the bottom-sheet peer is absent.
 *
 * @example
 * const presentation = sheetPresentation("dialog"); // "bottom-sheet" with @gorhom/bottom-sheet, else "dialog"
 */
export function sheetPresentation<Fallback extends "popover" | "dialog">(
  fallback: Fallback,
): "bottom-sheet" | Fallback {
  return isBottomSheetInstalled() ? "bottom-sheet" : fallback;
}
