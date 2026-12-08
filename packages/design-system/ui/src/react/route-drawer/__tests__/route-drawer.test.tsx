/**
 * Stackra file contract:
 * Purpose: proves the route binding end to end on the browser's History API: a link opens the drawer (its route is
 *          the `?invoice=` stand-in here), moving to the next step writes `?step=2` with replace (no new history
 *          entry), a reload of that address opens the same drawer at step 2, and Back closes it; closing it from
 *          inside plays the exit and then calls `onClose`.
 * Boundary: jsdom with real HeroUI and React Aria; jsdom has no scroll snapping, so the sheet's gesture is the browser's
 *           to check (the playground's end-to-end test). A test app stands in for a router: `useHistoryDrawerUrl` is
 *           the adapter, and pushing an entry then firing `popstate` is what a router's link does.
 * Runtime: browser
 * Governing contract: STA-3051 (a test opens a drawer from a link, reloads it at `?step=2`, and closes it with Back);
 *          ADR 0317 (decision 2); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";

import { DrawerUrlProvider } from "#react/route-drawer/drawer-url-provider";
import { ResourceDrawer } from "#react/route-drawer/resource-drawer";
import { RouteDrawer } from "#react/route-drawer/route-drawer";
import { useDrawerStep } from "#react/route-drawer/use-drawer-step";
import { useHistoryDrawerUrl } from "#react/route-drawer/use-history-drawer-url";

/** The longest a test waits for an open or a close: the transition gate lets go within 900 ms. */
const SETTLE = { timeout: 3000 };

/** Pushes `href` and tells the page, as a router's link does. */
const follow = (href: string): void => {
  window.history.pushState(null, "", href);
  window.dispatchEvent(new PopStateEvent("popstate"));
};

/** A stepped drawer of three steps; its title names the step. */
function InvoiceSteps(): ReactElement {
  const [step, goTo] = useDrawerStep(3);
  return (
    <ResourceDrawer
      title={`Invoice step ${step + 1}`}
      hideCancel
      primary={{ label: "Next", onPress: () => goTo(step + 1) }}
    >
      <p>{`Body of step ${step + 1}`}</p>
    </ResourceDrawer>
  );
}

/** A page with a link to invoice 42, whose drawer is open while the address names it. */
function Page({ onClose }: { readonly onClose: () => void }): ReactElement {
  const url = useHistoryDrawerUrl();
  return (
    <DrawerUrlProvider url={url}>
      <a
        href="/invoices?invoice=42"
        onClick={(event) => {
          event.preventDefault();
          follow("/invoices?invoice=42");
        }}
      >
        Open invoice 42
      </a>
      {url.get("invoice") === null ? null : (
        <RouteDrawer kind="invoice" onClose={onClose}>
          <InvoiceSteps />
        </RouteDrawer>
      )}
    </DrawerUrlProvider>
  );
}

describe("RouteDrawer (web)", () => {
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
    window.history.replaceState(null, "", "/invoices");
  });
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
    vi.unstubAllGlobals();
  });

  it("opens from a link, reloads at ?step=2 and closes with Back", async () => {
    const first = render(<Page onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("link", { name: "Open invoice 42" }));
    expect(await screen.findByRole("dialog", { name: "Invoice step 1" }, SETTLE)).toBeTruthy();
    const entries = window.history.length;

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: "Invoice step 2" }, SETTLE)).toBeTruthy();
    expect(new URLSearchParams(window.location.search).get("step")).toBe("2");
    // The step is written with replace: Back leaves the drawer instead of walking back through its steps.
    expect(window.history.length).toBe(entries);

    // A reload: the same address, a fresh page.
    first.unmount();
    render(<Page onClose={vi.fn()} />);
    expect(await screen.findByRole("dialog", { name: "Invoice step 2" }, SETTLE)).toBeTruthy();
    expect(screen.getByText("Body of step 2")).toBeTruthy();

    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), SETTLE);
    expect(window.location.search).toBe("");
  });

  it("reads a step out of range as the first step", async () => {
    window.history.replaceState(null, "", "/invoices?invoice=42&step=9");
    render(<Page onClose={vi.fn()} />);
    expect(await screen.findByRole("dialog", { name: "Invoice step 1" }, SETTLE)).toBeTruthy();
  });

  it("plays the exit when closed from inside, then calls onClose", async () => {
    window.history.replaceState(null, "", "/invoices?invoice=42");
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);
    await screen.findByRole("dialog", { name: "Invoice step 1" }, SETTLE);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1), SETTLE);
  });
});
