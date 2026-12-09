/**
 * Stackra file contract:
 * Purpose: proves the overlay base of the drawers addressed by the URL: Escape closes a clean drawer and focus goes back
 *          to what opened it; a drawer with unsaved edits asks inside itself (an alert dialog within the drawer), where
 *          Escape and Keep editing keep the edits and Discard closes; ⌘↵ presses the primary action and ⌘[ closes the
 *          top layer; a stack holds three layers, the third opens as a page and a fourth is refused, and an open
 *          stacked layer is written into `?layer=`; the resize edge moves 8 px a key and with Shift steps between 400,
 *          640 and 960, and the width is remembered for the kind of drawer; the form follows the window (a side drawer
 *          from the inline end, a
 *          bottom sheet below 900 px, the phone form below 640 px, the left edge in Arabic); one scrim on the bottom
 *          layer.
 * Boundary: jsdom with real HeroUI, React Aria and a ShortcutProvider; the theme CSS is not loaded, so attributes and
 *           classes are checked, not looks (the playground's end-to-end test renders the frames).
 * Runtime: browser
 * Governing contract: STA-3051 (the transition gate, the three-layer limit, width snapping and memory, the keys Esc,
 *          ⌘↵ and ⌘[ and focus return); WCAG 2.2 SC 2.1.2, 2.4.3 and 3.3.4; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { ShortcutProvider } from "@stackra/shortcuts/react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { I18nProvider } from "react-aria-components";

import { ROUTE_DRAWER_WIDTHS_KEY } from "#core/constants/route-drawer-widths-key.constant";
import { Button } from "#react/button/button";
import { DrawerUrlProvider } from "#react/route-drawer/drawer-url-provider";
import { OverlayDrawer } from "#react/route-drawer/overlay-drawer";
import { ResourceDrawer } from "#react/route-drawer/resource-drawer";
import { StackedDrawer } from "#react/route-drawer/stacked-drawer";
import { useDrawerLayer } from "#react/route-drawer/use-drawer-layer";
import { useDrawerStack } from "#react/route-drawer/use-drawer-stack";
import { useHistoryDrawerUrl } from "#react/route-drawer/use-history-drawer-url";

/** The longest a test waits for an open, a close or a question: the transition gate lets go within 900 ms. */
const SETTLE = { timeout: 3000 };

/** Presses a key with Control held, as ⌘ is on a Mac, on the window the ShortcutProvider listens to. */
const pressMod = (code: "Enter" | "BracketLeft") =>
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        code,
        key: code === "Enter" ? "Enter" : "[",
        ctrlKey: true,
        bubbles: true,
      }),
    );
  });

/** Sets the window's width and tells the page. */
const setWindowWidth = (width: number) =>
  act(() => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: width,
    });
    window.dispatchEvent(new Event("resize"));
  });

/** The panel's frame HeroUI draws (`Sheet.Content`), which carries the edge it opens from. */
const frame = async (): Promise<Element> =>
  waitFor(() => {
    const element = document.querySelector('[data-slot="sheet-content"]');
    if (element === null) throw new Error("no drawer");
    return element;
  }, SETTLE);

/** Does nothing: the default handler of a page that does not watch the save. */
const NOTHING = (): void => undefined;

/** An edit drawer whose note field marks it as holding unsaved edits. */
function Editor({ onSave }: { readonly onSave: () => void }): ReactElement {
  const layer = useDrawerLayer();
  return (
    <ResourceDrawer title="Edit invoice" primary={{ label: "Save", onPress: onSave }}>
      <input aria-label="Note" onChange={() => layer.setDirty(true)} />
    </ResourceDrawer>
  );
}

/** A page with an Edit button that opens the edit drawer. */
function EditPage({ onSave = NOTHING }: { readonly onSave?: () => void }): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <ShortcutProvider>
      <Button onPress={() => setIsOpen(true)}>Edit</Button>
      <OverlayDrawer isOpen={isOpen} onOpenChange={setIsOpen}>
        <Editor onSave={onSave} />
      </OverlayDrawer>
    </ShortcutProvider>
  );
}

/** A button that opens the stacked layer `id` of the drawer around it. */
function Opener({ id }: { readonly id: string }): ReactElement {
  const stack = useDrawerStack();
  return <Button onPress={() => stack.open(id)}>{`Open ${id}`}</Button>;
}

/** An open drawer, a stacked layer over it, a second over that, and a third that would be the fourth layer. */
function Stack(): ReactElement {
  return (
    <OverlayDrawer isOpen onOpenChange={NOTHING} label="Order">
      <Opener id="customer" />
      <StackedDrawer id="customer" label="Customer">
        <Opener id="address" />
        <StackedDrawer id="address" label="Address">
          <Opener id="notes" />
          <StackedDrawer id="notes" label="Notes">
            <p>Notes</p>
          </StackedDrawer>
        </StackedDrawer>
      </StackedDrawer>
    </OverlayDrawer>
  );
}

/** The stack with its layers addressed on the browser's History API. */
function AddressedStack(): ReactElement {
  return (
    <DrawerUrlProvider url={useHistoryDrawerUrl()}>
      <Stack />
    </DrawerUrlProvider>
  );
}

describe("OverlayDrawer (web)", () => {
  // jsdom lacks the two browser APIs React Aria's scroll-snap sheet reads; the gesture itself is not simulated.
  beforeEach(() => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}

        unobserve() {}

        disconnect() {}

        takeRecords() {
          return [];
        }
      },
    );
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value(this: HTMLElement) {
        queueMicrotask(() => this.dispatchEvent(new Event("scrollend")));
      },
    });
    window.localStorage.clear();
    window.history.replaceState(null, "", "/orders");
  });
  afterEach(() => {
    // Unmount before the stand-ins go: a bottom sheet left open would draw again for the wider window below and build
    // React Aria's IntersectionObserver after it is unstubbed.
    cleanup();
    Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    setWindowWidth(1024);
  });

  it("closes a clean drawer on Escape and gives focus back to what opened it", async () => {
    render(<EditPage />);
    const opener = screen.getByRole("button", { name: "Edit" });
    act(() => opener.focus());
    fireEvent.click(opener);
    const dialog = await screen.findByRole("dialog", { name: "Edit invoice" }, SETTLE);
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), SETTLE);
    await waitFor(() => expect(document.activeElement).toBe(opener), SETTLE);
  });

  it("asks inside the drawer before Escape drops unsaved edits", async () => {
    render(<EditPage />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const note = await screen.findByRole("textbox", { name: "Note" }, SETTLE);
    fireEvent.change(note, { target: { value: "Paid by card" } });

    fireEvent.keyDown(note, { key: "Escape" });
    const question = await screen.findByRole(
      "alertdialog",
      { name: "Discard unsaved changes?" },
      SETTLE,
    );
    // The question sits inside the drawer, not in a dialog of its own, and focus starts on the safe answer.
    expect(screen.getByRole("dialog", { name: "Edit invoice" }).contains(question)).toBe(true);
    expect(document.activeElement).toBe(
      within(question).getByRole("button", { name: "Keep editing" }),
    );

    // Escape on the question keeps the edits and the drawer.
    fireEvent.keyDown(within(question).getByRole("button", { name: "Keep editing" }), {
      key: "Escape",
    });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull(), SETTLE);
    expect(screen.getByRole("dialog", { name: "Edit invoice" })).toBeTruthy();

    // Asked again, Discard drops the edits and closes the drawer.
    fireEvent.keyDown(note, { key: "Escape" });
    fireEvent.click(await screen.findByRole("button", { name: "Discard" }, SETTLE));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), SETTLE);
  });

  it("asks before Close drops unsaved edits too", async () => {
    render(<EditPage />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Note" }, SETTLE), {
      target: { value: "Paid" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(
      await screen.findByRole("alertdialog", { name: "Discard unsaved changes?" }, SETTLE),
    ).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Edit invoice" })).toBeTruthy();
  });

  it("presses the primary action on ⌘↵ and closes the top layer on ⌘[", async () => {
    const onSave = vi.fn();
    render(<EditPage onSave={onSave} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    await screen.findByRole("dialog", { name: "Edit invoice" }, SETTLE);
    pressMod("Enter");
    expect(onSave).toHaveBeenCalledTimes(1);
    pressMod("BracketLeft");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), SETTLE);
  });

  it("stacks three layers, opens the third as a page and refuses a fourth", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<Stack />);
    fireEvent.click(await screen.findByRole("button", { name: "Open customer" }, SETTLE));
    const customer = await screen.findByRole("dialog", { name: "Customer" }, SETTLE);
    expect(customer.getAttribute("data-depth")).toBe("2");
    expect(customer.getAttribute("data-width")).toBe("standard");

    fireEvent.click(await screen.findByRole("button", { name: "Open address" }, SETTLE));
    const address = await screen.findByRole("dialog", { name: "Address" }, SETTLE);
    expect(address.getAttribute("data-depth")).toBe("3");
    expect(address.getAttribute("data-width")).toBe("full");

    fireEvent.click(await screen.findByRole("button", { name: "Open notes" }, SETTLE));
    await waitFor(
      () =>
        expect(error.mock.calls.some(([message]) => String(message).includes("is refused"))).toBe(
          true,
        ),
      SETTLE,
    );
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(3);
    expect(screen.queryByText("Notes")).toBeNull();
  });

  it("writes an open stacked layer into ?layer= and reopens it from the address", async () => {
    const first = render(<AddressedStack />);
    fireEvent.click(await screen.findByRole("button", { name: "Open customer" }, SETTLE));
    await screen.findByRole("dialog", { name: "Customer" }, SETTLE);
    await waitFor(
      () => expect(new URLSearchParams(window.location.search).get("layer")).toBe("customer"),
      SETTLE,
    );
    first.unmount();
    // A reload of the same address rebuilds the stack.
    render(<AddressedStack />);
    expect(await screen.findByRole("dialog", { name: "Customer" }, SETTLE)).toBeTruthy();
  });

  it("moves 8 px a key, steps between 400, 640 and 960 with Shift and remembers the width per kind", async () => {
    const drawer = (
      <OverlayDrawer isOpen onOpenChange={NOTHING} label="Invoice" kind="invoice">
        <p>Body</p>
      </OverlayDrawer>
    );
    const first = render(drawer);
    const edge = await screen.findByRole("separator", { name: "Resize drawer" }, SETTLE);
    expect(edge.getAttribute("aria-valuenow")).toBe("640");
    // The drawer sits on the right, so the left arrow widens it: 8 px, or with Shift to the next step.
    fireEvent.keyDown(edge, { key: "ArrowLeft" });
    expect(edge.getAttribute("aria-valuenow")).toBe("648");
    fireEvent.keyDown(edge, { key: "ArrowLeft", shiftKey: true });
    expect(edge.getAttribute("aria-valuenow")).toBe("960");
    expect(JSON.parse(window.localStorage.getItem(ROUTE_DRAWER_WIDTHS_KEY) ?? "{}")).toEqual({
      invoice: 960,
    });
    first.unmount();

    render(drawer);
    const again = await screen.findByRole("separator", { name: "Resize drawer" }, SETTLE);
    expect(again.getAttribute("aria-valuenow")).toBe("960");
    // Back to the standard step, the width it opens at, so nothing is remembered.
    fireEvent.keyDown(again, { key: "ArrowRight", shiftKey: true });
    expect(again.getAttribute("aria-valuenow")).toBe("640");
    expect(JSON.parse(window.localStorage.getItem(ROUTE_DRAWER_WIDTHS_KEY) ?? "{}")).toEqual({});
    // Home goes to the narrow step.
    fireEvent.keyDown(again, { key: "Home" });
    expect(again.getAttribute("aria-valuenow")).toBe("400");
    expect(JSON.parse(window.localStorage.getItem(ROUTE_DRAWER_WIDTHS_KEY) ?? "{}")).toEqual({
      invoice: 400,
    });
    // A double click goes back to the width it opens at.
    fireEvent.doubleClick(again);
    expect(again.getAttribute("aria-valuenow")).toBe("640");
    expect(JSON.parse(window.localStorage.getItem(ROUTE_DRAWER_WIDTHS_KEY) ?? "{}")).toEqual({});
  });

  it("opens from the inline end: the right in English, the left in Arabic", async () => {
    const drawer = (
      <OverlayDrawer isOpen onOpenChange={NOTHING} label="Filters">
        <p>Body</p>
      </OverlayDrawer>
    );
    const first = render(drawer);
    expect((await frame()).getAttribute("data-placement")).toBe("right");
    first.unmount();
    render(<I18nProvider locale="ar">{drawer}</I18nProvider>);
    expect((await frame()).getAttribute("data-placement")).toBe("left");
  });

  it("is a bottom sheet below 900 px, and a form takes the phone form below 640 px", async () => {
    setWindowWidth(800);
    const first = render(
      <OverlayDrawer isOpen onOpenChange={NOTHING} label="Filters">
        <p>Body</p>
      </OverlayDrawer>,
    );
    const sheet = await frame();
    expect(sheet.getAttribute("data-placement")).toBe("bottom");
    // A read-only sheet rests part way; there is no resize edge on a sheet.
    expect(sheet.hasAttribute("data-snap-points")).toBe(true);
    expect(screen.queryByRole("separator")).toBeNull();
    first.unmount();

    setWindowWidth(600);
    render(
      <OverlayDrawer isOpen onOpenChange={NOTHING} label="Edit" isForm>
        <p>Body</p>
      </OverlayDrawer>,
    );
    const form = await frame();
    expect(form.getAttribute("data-placement")).toBe("bottom");
    // A form opens at its full height, never part way.
    expect(form.hasAttribute("data-snap-points")).toBe(false);
    expect(screen.getByRole("dialog", { name: "Edit" }).getAttribute("data-layout")).toBe("phone");
  });

  it("draws one scrim, on the bottom layer, solid under reduced transparency", async () => {
    render(
      <OverlayDrawer isOpen onOpenChange={NOTHING} label="Order">
        <p>Body</p>
      </OverlayDrawer>,
    );
    await screen.findByRole("dialog", { name: "Order" }, SETTLE);
    const overlay = document.querySelector('[data-slot="sheet-overlay"]');
    expect(overlay?.className).toContain("bg-background/55");
    expect(overlay?.className).toContain(
      "[@media(prefers-reduced-transparency:reduce)]:bg-background",
    );
    expect(document.querySelector(".sheet__backdrop--blur")).not.toBeNull();
  });
});
