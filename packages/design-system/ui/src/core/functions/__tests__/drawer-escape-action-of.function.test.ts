/**
 * Stackra file contract:
 * Purpose: proves the order in which Escape closes things in a drawer: a layer under another never answers; an open
 *          picker closes before anything else; then the discard question goes away and the edits stay; then a drawer
 *          with unsaved edits asks; only a clean top layer closes.
 * Boundary: pure function, no DOM.
 * Runtime: node
 * Governing contract: STA-3051 (Esc closes the top layer, an open picker first, and asks before dropping unsaved
 *          edits); WCAG 2.2 SC 2.1.2 and 3.3.4; ADR 0022.
 */
import { drawerEscapeActionOf } from "#core/functions/drawer-escape-action-of.function";
import type { DrawerEscapeState } from "#core/types/drawer-escape-state.type";

/** A clean top layer with nothing open inside it; each case changes what it names. */
const state = (changes: Partial<DrawerEscapeState> = {}): DrawerEscapeState => ({
  isTopLayer: true,
  isPickerOpen: false,
  isPromptOpen: false,
  isDirty: false,
  ...changes,
});

describe("drawerEscapeActionOf", () => {
  it("closes a clean top layer", () => {
    expect(drawerEscapeActionOf(state())).toBe("close");
  });

  it("asks first when the top layer holds unsaved edits", () => {
    expect(drawerEscapeActionOf(state({ isDirty: true }))).toBe("ask");
  });

  it("puts the question away, keeping the edits, when it is showing", () => {
    expect(drawerEscapeActionOf(state({ isDirty: true, isPromptOpen: true }))).toBe("prompt");
  });

  it("leaves an open picker to close first, before the question or the drawer", () => {
    expect(drawerEscapeActionOf(state({ isPickerOpen: true }))).toBe("picker");
    expect(drawerEscapeActionOf(state({ isPickerOpen: true, isDirty: true }))).toBe("picker");
    expect(
      drawerEscapeActionOf(state({ isPickerOpen: true, isDirty: true, isPromptOpen: true })),
    ).toBe("picker");
  });

  it("does nothing in a layer under another: the top layer answers", () => {
    expect(drawerEscapeActionOf(state({ isTopLayer: false }))).toBe("none");
    expect(drawerEscapeActionOf(state({ isTopLayer: false, isDirty: true }))).toBe("none");
    expect(drawerEscapeActionOf(state({ isTopLayer: false, isPickerOpen: true }))).toBe("none");
  });

  it("walks the order one Escape at a time: picker, then question, then the drawer", () => {
    const presses = [
      state({ isPickerOpen: true, isDirty: true }),
      state({ isDirty: true }),
      state({ isDirty: true, isPromptOpen: true }),
      state(),
    ].map(drawerEscapeActionOf);
    expect(presses).toEqual(["picker", "ask", "prompt", "close"]);
  });
});
