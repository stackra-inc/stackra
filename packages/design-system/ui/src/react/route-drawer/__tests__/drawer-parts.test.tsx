/**
 * Stackra file contract:
 * Purpose: proves the drawer parts on the one width scale: the deprecated `size` draws at the nearest step; the width
 *          menu in a `ResourceDrawer`'s head checks the width now, sets a chosen one the way the resize edge does and
 *          remembers it (Full too), opens on W, and is absent on a bottom sheet; the head and foot are 56 px with a
 *          16 px title; the notice band sits under the head as a polite live region; a layer under the top one is
 *          covered and shows a strip that names it and goes back to it, asking first in a layer that holds edits; and
 *          a `DrawerArea` hands its edges to the drawers, which portal into its layer and clip their scrim to it.
 * Boundary: jsdom with real HeroUI, React Aria and a ShortcutProvider; the theme CSS is not loaded and jsdom has no
 *           layout, so attributes, classes and custom properties are checked, not looks (the playground's end-to-end
 *           test renders the frames).
 * Runtime: browser
 * Governing contract: STA-3811 (one width scale, the width menu and W, the notice slot, the strips of the layers
 *          below, drawers over the main area only); WCAG 2.2 SC 2.1.1, 4.1.2 and 4.1.3; ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { ShortcutProvider } from "@stackra/shortcuts/react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactElement } from "react";

import { ROUTE_DRAWER_WIDTHS_KEY } from "#core/constants/route-drawer-widths-key.constant";
import { Alert } from "#react/alert/alert";
import { Button } from "#react/button/button";
import { DrawerArea } from "#react/route-drawer/drawer-area";
import { OverlayDrawer } from "#react/route-drawer/overlay-drawer";
import { ResourceDrawer } from "#react/route-drawer/resource-drawer";
import { StackedDrawer } from "#react/route-drawer/stacked-drawer";
import { useDrawerLayer } from "#react/route-drawer/use-drawer-layer";
import { useDrawerStack } from "#react/route-drawer/use-drawer-stack";

/** The longest a test waits for an open, a close or a question: the transition gate lets go within 900 ms. */
const SETTLE = { timeout: 3000 };

/** Does nothing: the default handler of a page that does not watch the drawer. */
const NOTHING = (): void => undefined;

/** The remembered widths in this browser. */
const remembered = (): unknown =>
  JSON.parse(window.localStorage.getItem(ROUTE_DRAWER_WIDTHS_KEY) ?? "{}");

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

/** Whether `later` comes after `earlier` in the document. */
const follows = (earlier: Node, later: Node): boolean =>
  (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

/** An invoice drawer with the shared layout, its width remembered under `invoice`. */
function Invoice(): ReactElement {
  return (
    <ShortcutProvider>
      <OverlayDrawer isOpen onOpenChange={NOTHING} kind="invoice">
        <ResourceDrawer title="Invoice INV-1" primary={{ label: "Save", onPress: NOTHING }}>
          <p>Body</p>
        </ResourceDrawer>
      </OverlayDrawer>
    </ShortcutProvider>
  );
}

/** A button that opens the stacked layer `id` of the drawer around it. */
function Opener({ id }: { readonly id: string }): ReactElement {
  const stack = useDrawerStack();
  return <Button onPress={() => stack.open(id)}>{`Open ${id}`}</Button>;
}

/** A note field that marks its layer as holding unsaved edits. */
function Note(): ReactElement {
  const layer = useDrawerLayer();
  return <input aria-label="Note" onChange={() => layer.setDirty(true)} />;
}

/** An order drawer with a narrow customer layer over it, which holds a note field. */
function TwoLayers(): ReactElement {
  return (
    <OverlayDrawer isOpen onOpenChange={NOTHING} label="Order">
      <Opener id="customer" />
      <StackedDrawer id="customer" width="narrow">
        <ResourceDrawer title="Customer">
          <Note />
        </ResourceDrawer>
      </StackedDrawer>
    </OverlayDrawer>
  );
}

/** The area's box: the main area of a 1024 x 768 window, 52 from the start, 40 from the top. */
const AREA_BOX = {
  x: 52,
  y: 40,
  top: 40,
  left: 52,
  right: 952,
  bottom: 640,
  width: 900,
  height: 600,
  toJSON: () => ({}),
} as DOMRect;

describe("Drawer parts (web)", () => {
  // jsdom lacks the two browser APIs React Aria's scroll-snap sheet reads; the gesture itself is not simulated. The
  // scroll stub stays for the whole file: a menu scrolls its focused item into view on a frame that can land late.
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value(this: HTMLElement) {
        queueMicrotask(() => this.dispatchEvent(new Event("scrollend")));
      },
    });
  });
  afterAll(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
  });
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
    window.localStorage.clear();
    window.history.replaceState(null, "", "/orders");
  });
  afterEach(() => {
    // Unmount before the stand-ins go: a bottom sheet left open would draw again for the wider window below and build
    // React Aria's IntersectionObserver after it is unstubbed.
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    setWindowWidth(1024);
  });

  it("draws the deprecated size at the nearest step: the old narrow (560) at standard (640)", async () => {
    render(
      <OverlayDrawer isOpen onOpenChange={NOTHING} label="Filters" size="narrow">
        <p>Body</p>
      </OverlayDrawer>,
    );
    const dialog = await screen.findByRole("dialog", { name: "Filters" }, SETTLE);
    expect(dialog.getAttribute("data-width")).toBe("standard");
    expect(
      screen.getByRole("separator", { name: "Resize drawer" }).getAttribute("aria-valuenow"),
    ).toBe("640");
  });

  it("sets the width from the menu in the head, checks the width now and remembers the choice", async () => {
    render(<Invoice />);
    const trigger = await screen.findByRole("button", { name: "Drawer width: Standard" }, SETTLE);
    expect(trigger.getAttribute("aria-keyshortcuts")).toBe("W");
    act(() => trigger.click());
    const menu = await screen.findByRole("menu", {}, SETTLE);
    const item = (name: RegExp) => within(menu).getByRole("menuitemradio", { name });
    expect(item(/^Standard/u).getAttribute("aria-checked")).toBe("true");
    expect(item(/^Narrow/u).textContent).toContain("400 px");
    act(() => item(/^Wide/u).click());
    await waitFor(
      () =>
        expect(
          screen.getByRole("separator", { name: "Resize drawer" }).getAttribute("aria-valuenow"),
        ).toBe("960"),
      SETTLE,
    );
    expect(remembered()).toEqual({ invoice: 960 });
    expect(screen.getByRole("button", { name: "Drawer width: Wide" })).toBeTruthy();
  });

  it("sets Full from the menu, which has no resize edge, and remembers it", async () => {
    render(<Invoice />);
    act(() => screen.getByRole("button", { name: "Drawer width: Standard" }).click());
    const menu = await screen.findByRole("menu", {}, SETTLE);
    act(() => within(menu).getByRole("menuitemradio", { name: /^Full/u }).click());
    await waitFor(() => expect(screen.queryByRole("separator")).toBeNull(), SETTLE);
    expect(remembered()).toEqual({ invoice: "full" });
    expect(screen.getByRole("button", { name: "Drawer width: Full" })).toBeTruthy();
  });

  it("opens the width menu on W while the drawer is the top layer", async () => {
    render(<Invoice />);
    await screen.findByRole("dialog", { name: "Invoice INV-1" }, SETTLE);
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "w", code: "KeyW", bubbles: true }));
    });
    const menu = await screen.findByRole("menu", {}, SETTLE);
    expect(
      within(menu)
        .getByRole("menuitemradio", { name: /^Standard/u })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("has no width menu on a bottom sheet", async () => {
    setWindowWidth(800);
    render(<Invoice />);
    await screen.findByRole("dialog", { name: "Invoice INV-1" }, SETTLE);
    expect(screen.queryByRole("button", { name: /Drawer width/u })).toBeNull();
  });

  it("draws a 56 px head with a 16 px title and a 56 px foot", async () => {
    render(<Invoice />);
    const title = await screen.findByRole("heading", { name: "Invoice INV-1" }, SETTLE);
    expect(title.className).toContain("text-base");
    expect(document.querySelector('[data-slot="sheet-header"]')?.className).toContain("min-h-14");
    expect(document.querySelector('[data-slot="sheet-footer"]')?.className).toContain("min-h-14");
  });

  it("puts one notice under the head, in a polite live region that stays mounted", async () => {
    const { rerender } = render(
      <OverlayDrawer isOpen onOpenChange={NOTHING}>
        <ResourceDrawer title="Run" toolbar={<p>Tools</p>}>
          <p>Body</p>
        </ResourceDrawer>
      </OverlayDrawer>,
    );
    const title = await screen.findByRole("heading", { name: "Run" }, SETTLE);
    const band = document.querySelector('[data-slot="resource-drawer-notice"]');
    expect(band?.getAttribute("aria-live")).toBe("polite");
    expect(band?.textContent).toBe("");
    rerender(
      <OverlayDrawer isOpen onOpenChange={NOTHING}>
        <ResourceDrawer
          title="Run"
          toolbar={<p>Tools</p>}
          notice={<Alert title="A newer version exists" actions={<Button>Reload</Button>} />}
        >
          <p>Body</p>
        </ResourceDrawer>
      </OverlayDrawer>,
    );
    const shown = document.querySelector('[data-slot="resource-drawer-notice"]');
    // The same band, now holding the notice, between the head and the toolbar.
    expect(shown).toBe(band);
    expect(shown?.textContent).toContain("A newer version exists");
    expect(within(shown as HTMLElement).getByRole("button", { name: "Reload" })).toBeTruthy();
    expect(follows(title, shown as Node)).toBe(true);
    expect(follows(shown as Node, screen.getByText("Tools"))).toBe(true);
  });

  it("shows the layer under the top one as a strip that names it, and goes back to it", async () => {
    render(<TwoLayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Open customer" }, SETTLE));
    await screen.findByRole("dialog", { name: "Customer" }, SETTLE);
    const strip = await screen.findByRole("button", { name: "Back to Order" }, SETTLE);
    expect(strip.hasAttribute("data-react-aria-top-layer")).toBe(true);
    expect(strip.textContent).toContain("Order");
    const order = strip.closest('[role="dialog"]');
    expect(order?.getAttribute("data-covered")).toBe("true");
    // The covered layer has no resize edge and its content is inert; the strip is outside that content.
    expect(order?.querySelector('[data-slot="route-drawer-resize-handle"]')).toBeNull();
    expect(order?.querySelector("[inert]")?.contains(strip)).toBe(false);

    fireEvent.click(strip);
    await waitFor(
      () => expect(screen.queryByRole("dialog", { name: "Customer" })).toBeNull(),
      SETTLE,
    );
    await waitFor(
      () => expect(screen.queryByRole("button", { name: "Back to Order" })).toBeNull(),
      SETTLE,
    );
    expect(screen.getByRole("dialog", { name: "Order" }).hasAttribute("data-covered")).toBe(false);
  });

  it("asks first when the layer over it holds unsaved edits", async () => {
    render(<TwoLayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Open customer" }, SETTLE));
    fireEvent.change(await screen.findByRole("textbox", { name: "Note" }, SETTLE), {
      target: { value: "Call back" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Back to Order" }, SETTLE));
    const question = await screen.findByRole(
      "alertdialog",
      { name: "Discard unsaved changes?" },
      SETTLE,
    );
    expect(screen.getByRole("dialog", { name: "Customer" }).contains(question)).toBe(true);
    fireEvent.click(within(question).getByRole("button", { name: "Discard" }));
    await waitFor(
      () => expect(screen.queryByRole("dialog", { name: "Customer" })).toBeNull(),
      SETTLE,
    );
  });

  it("stands over a DrawerArea: it portals into the area's layer, which carries the area's edges", async () => {
    const box = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      return this.getAttribute("data-slot") === "drawer-area" ? AREA_BOX : box.call(this);
    });
    render(
      <DrawerArea>
        <OverlayDrawer isOpen onOpenChange={NOTHING} label="Order">
          <p>Body</p>
        </OverlayDrawer>
      </DrawerArea>,
    );
    const dialog = await screen.findByRole("dialog", { name: "Order" }, SETTLE);
    const layer = document.querySelector<HTMLElement>('[data-slot="drawer-area-layer"]');
    expect(layer?.contains(dialog)).toBe(true);
    // 1024 x 768 window: the area ends 72 from the right and 128 from the bottom.
    expect(layer?.style.getPropertyValue("--drawer-area-top")).toBe("40px");
    expect(layer?.style.getPropertyValue("--drawer-area-right")).toBe("72px");
    expect(layer?.style.getPropertyValue("--drawer-area-bottom")).toBe("128px");
    expect(layer?.style.getPropertyValue("--drawer-area-left")).toBe("52px");
    // The overlay, and the scrim in it, stop at the area's edges.
    expect(document.querySelector('[data-slot="sheet-overlay"]')?.className).toContain(
      "[clip-path:inset(var(--drawer-area-top,0)",
    );
  });
});
