/**
 * Stackra file contract:
 * Purpose: proves the web Modal's `window` size: a window centred at its own size (the size variables on the dialog,
 *          read by its classes, on HeroUI's `cover`) over the backdrop colour at 45 % with no blur; `Modal.Expand`
 *          filling the screen and restoring it on its own and, when the app owns the state, only through
 *          `isExpanded`, starting from `defaultExpanded` only on a page that offers Expand; the full-screen sheet that
 *          rises from the bottom below a 1024 px viewport, with no Expand; the button named "Expand" or "Restore", its
 *          name shown as its tooltip; Mod+Shift+Enter opening the page outside the window apart from the Mod+Enter
 *          confirm; nothing of a window around any other size; and the types.
 * Boundary: jsdom with real HeroUI and React Aria, a viewport of jsdom's 1024 px unless a test narrows it; the theme
 *           CSS is not loaded, so classes and variables are checked, not looks or sizes.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0312; ADR 0508 (keys); WCAG 2.2 SC 1.4.13 and 4.1.2; STA-3811 (the
 *          Settings window); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { ShortcutProvider } from "@stackra/shortcuts/react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";

import { Modal } from "#react/modal/modal";
import type { ModalExpandProps } from "#react/modal/modal-expand.props";
import type { ModalProps } from "#react/modal/modal.props";

const press = (element: HTMLElement) => act(() => element.click());

/** Sets the viewport's width, as `useBreakpoint` reads it. */
const widthOf = (width: number) =>
  Object.defineProperty(window, "innerWidth", { value: width, configurable: true });

/** A key press on the window, where the ShortcutProvider listens. */
const key = (init: KeyboardEventInit) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, ...init }));
  });

/** Puts the page in keyboard modality, then focuses the element: React Aria shows a tooltip on keyboard focus only. */
function focusByKeyboard(element: HTMLElement) {
  fireEvent.keyDown(document.body, { key: "Tab" });
  act(() => element.focus());
}

/** An open window whose header offers Expand unless `hasExpand` is false; the caller's props win. */
function sample(props: Partial<ModalProps> = {}, { hasExpand = true } = {}): ReactElement {
  return (
    <Modal size="window" defaultOpen label="Settings" {...props}>
      <Modal.Header>
        {hasExpand ? <Modal.Expand /> : null}
        <Modal.Close label="Close" />
      </Modal.Header>
      <Modal.Body>Members</Modal.Body>
    </Modal>
  );
}

const dialog = () => screen.getByRole("dialog", { name: "Settings" });

const containerOf = (element: HTMLElement) => element.closest('[data-slot="modal-container"]');

const backdrop = () => document.querySelector('[data-slot="modal-backdrop"]');

describe("Modal window (web)", () => {
  const original = window.innerWidth;
  afterEach(() => widthOf(original));

  it("is a window centred at its own size, over the backdrop colour at 45 % with no blur", () => {
    render(sample());
    const shown = dialog();
    expect(shown.getAttribute("data-window")).toBe("window");
    expect(shown.style.getPropertyValue("--modal-window-width")).toBe("clamp(960px, 80vw, 1200px)");
    expect(shown.style.getPropertyValue("--modal-window-height")).toBe("clamp(640px, 86vh, 860px)");
    for (const name of [
      "modal__dialog--cover",
      "w-(--modal-window-width)",
      "h-(--modal-window-height)",
      "max-w-full",
    ])
      expect(shown.classList.contains(name), name).toBe(true);
    expect(containerOf(shown)?.getAttribute("data-placement")).toBe("auto");
    expect(backdrop()?.className).toContain("bg-[color:oklch(from_var(--backdrop)_l_c_h_/_0.45)]");
    expect(backdrop()?.classList.contains("modal__backdrop--blur")).toBe(false);
  });

  it("fills the screen from Expand and comes back from Restore when it owns the state", () => {
    render(sample());
    press(screen.getByRole("button", { name: "Expand" }));
    expect(dialog().getAttribute("data-window")).toBe("expanded");
    expect(dialog().classList.contains("w-(--modal-window-width)")).toBe(false);
    expect(containerOf(dialog())?.classList.contains("p-3")).toBe(true);
    press(screen.getByRole("button", { name: "Restore" }));
    expect(dialog().getAttribute("data-window")).toBe("window");
    expect(screen.getByRole("button", { name: "Expand" })).toBeTruthy();
  });

  it("asks the app when the app owns the state, and follows `isExpanded`", () => {
    const onExpandedChange = vi.fn();
    const { rerender } = render(sample({ isExpanded: false, onExpandedChange }));
    press(screen.getByRole("button", { name: "Expand" }));
    expect(onExpandedChange).toHaveBeenCalledWith(true);
    // Controlled: the window waits for the app to agree.
    expect(dialog().getAttribute("data-window")).toBe("window");
    rerender(sample({ isExpanded: true, onExpandedChange }));
    expect(dialog().getAttribute("data-window")).toBe("expanded");
    press(screen.getByRole("button", { name: "Restore" }));
    expect(onExpandedChange).toHaveBeenLastCalledWith(false);
    expect(dialog().getAttribute("data-window")).toBe("expanded");
  });

  it("starts expanded from `defaultExpanded`, but only on a page that offers Expand", () => {
    const { rerender } = render(sample({ defaultExpanded: true }, { hasExpand: false }));
    expect(dialog().getAttribute("data-window")).toBe("window");
    rerender(sample({ defaultExpanded: true }));
    expect(dialog().getAttribute("data-window")).toBe("expanded");
    expect(screen.getByRole("button", { name: "Restore" })).toBeTruthy();
  });

  it("is a full-screen sheet rising from the bottom below a 1024 px viewport, with no Expand", () => {
    widthOf(800);
    render(sample({ defaultExpanded: true }));
    const shown = dialog();
    expect(shown.getAttribute("data-window")).toBe("sheet");
    expect(shown.classList.contains("modal__dialog--full")).toBe(true);
    const container = containerOf(shown);
    expect(container?.classList.contains("modal__container--full")).toBe(true);
    expect(container?.getAttribute("data-placement")).toBe("bottom");
    expect(container?.className).toContain("slide-in-from-bottom-full");
    expect(screen.queryByRole("button", { name: "Expand" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
  });

  it("names the button by what a press does, with no pressed state, and shows the name as its tooltip", () => {
    render(sample());
    const expand = screen.getByRole("button", { name: "Expand" });
    expect(expand.hasAttribute("aria-pressed")).toBe(false);
    focusByKeyboard(expand);
    expect(screen.getByRole("tooltip", { hidden: true }).textContent).toBe("Expand");
  });

  it("opens the page outside on Mod+Shift+Enter, apart from the Mod+Enter confirm", () => {
    const onOpenOutside = vi.fn();
    const onConfirm = vi.fn();
    render(<ShortcutProvider>{sample({ onOpenOutside, onConfirm })}</ShortcutProvider>);
    key({ code: "Enter", key: "Enter", ctrlKey: true, shiftKey: true });
    expect(onOpenOutside).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    key({ code: "Enter", key: "Enter", ctrlKey: true });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenOutside).toHaveBeenCalledTimes(1);
  });

  it("draws no Expand, scrim or shape around any other size", () => {
    render(
      <Modal defaultOpen label="Settings">
        <Modal.Expand />
        <Modal.Body>Members</Modal.Body>
      </Modal>,
    );
    expect(screen.queryByRole("button", { name: "Expand" })).toBeNull();
    expect(dialog().hasAttribute("data-window")).toBe(false);
    expect(dialog().style.getPropertyValue("--modal-window-width")).toBe("");
    expect(backdrop()?.className).not.toContain("oklch");
  });

  it("types: takes the window size and leaves Expand's icon, name, press and keys to the window", () => {
    expectTypeOf<"window">().toExtend<NonNullable<ModalProps["size"]>>();
    expectTypeOf<ModalProps["onExpandedChange"]>().toEqualTypeOf<
      ((isExpanded: boolean) => void) | undefined
    >();
    expectTypeOf<ModalExpandProps>().not.toHaveProperty("icon");
    expectTypeOf<ModalExpandProps>().not.toHaveProperty("label");
    expectTypeOf<ModalExpandProps>().not.toHaveProperty("onPress");
    expectTypeOf<ModalExpandProps>().not.toHaveProperty("shortcut");
    expectTypeOf<ModalExpandProps>().not.toHaveProperty("href");
  });
});
