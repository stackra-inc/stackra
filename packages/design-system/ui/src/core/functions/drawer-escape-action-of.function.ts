/**
 * Stackra file contract:
 * Purpose: `drawerEscapeActionOf`, what Escape does in a drawer, decided in this order: a layer under another does
 *          nothing (the top layer answers); a key from an open picker leaves the picker to close; an open discard
 *          question goes away and the edits stay; a drawer with unsaved edits asks first; any other drawer closes.
 * Boundary: pure; the drawer reads the state from its own flags and the key's target.
 * Runtime: isomorphic
 * Governing contract: ADR 0312 (overlay dismissal); STA-3051 (Esc closes the top layer, an open picker first, and asks
 *          before dropping unsaved edits); WCAG 2.2 SC 2.1.2 and 3.3.4.
 */
import type { DrawerEscapeAction } from "#core/types/drawer-escape-action.type";
import type { DrawerEscapeState } from "#core/types/drawer-escape-state.type";

/**
 * What Escape does in a drawer in `state`.
 *
 * @param state - the drawer's layer, picker, question and edit state.
 * @returns the action, first match wins.
 * @example
 * drawerEscapeActionOf({ isTopLayer: true, isPickerOpen: false, isPromptOpen: false, isDirty: true }); // "ask"
 */
export function drawerEscapeActionOf(state: DrawerEscapeState): DrawerEscapeAction {
  if (!state.isTopLayer) return "none";
  if (state.isPickerOpen) return "picker";
  if (state.isPromptOpen) return "prompt";
  return state.isDirty ? "ask" : "close";
}
