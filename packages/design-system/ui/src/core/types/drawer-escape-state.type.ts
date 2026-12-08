/**
 * Stackra file contract:
 * Purpose: `DrawerEscapeState`, what a drawer knows when Escape is pressed inside it: whether it is the top layer,
 *          whether the key came from an open picker, whether its discard question is showing and whether it holds
 *          unsaved edits. `drawerEscapeActionOf` turns it into what Escape does.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (one declaration per file); STA-3051 (the order Escape closes things in).
 */

/** The state Escape is judged against. */
export interface DrawerEscapeState {
  /** True when no drawer is stacked over this one, so Escape is this drawer's to answer. */
  readonly isTopLayer: boolean;
  /** True when the key came from a picker whose list is open (a combo box, a select, a menu button). */
  readonly isPickerOpen: boolean;
  /** True when the drawer's own "discard unsaved changes?" question is showing. */
  readonly isPromptOpen: boolean;
  /** True when the drawer holds edits that closing would drop. */
  readonly isDirty: boolean;
}
