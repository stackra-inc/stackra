/**
 * Stackra file contract:
 * Purpose: proves the browser address driver reads `location.search`, replaces the history entry (keeping its state) or
 *          adds one with the path and hash kept, hears Back through `popstate`, and stops hearing when told.
 * Boundary: jsdom's own location and history.
 * Runtime: browser
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: a default adapter over
 *          the browser); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { WINDOW_COLLECTION_ADDRESS } from "#core/constants/window-collection-address.constant";

describe("WINDOW_COLLECTION_ADDRESS", () => {
  beforeEach(() => window.history.replaceState({ router: 1 }, "", "/orders?tab=open#top"));

  it("reads the query and writes it in place, keeping the path, the hash and the entry's state", () => {
    expect(WINDOW_COLLECTION_ADDRESS.read()).toBe("?tab=open");
    const length = window.history.length;
    WINDOW_COLLECTION_ADDRESS.write("tab=open&q=ada", { replace: true });
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe(
      "/orders?tab=open&q=ada#top",
    );
    expect(window.history.state).toEqual({ router: 1 });
    expect(window.history.length).toBe(length);
  });

  it("adds an entry for any other change, and writes no ? for an empty query", () => {
    const length = window.history.length;
    WINDOW_COLLECTION_ADDRESS.write("", { replace: false });
    expect(window.history.length).toBe(length + 1);
    expect(`${window.location.pathname}${window.location.search}`).toBe("/orders");
  });

  it("hears Back through popstate until it is told to stop", () => {
    const heard = vi.fn();
    const stop = WINDOW_COLLECTION_ADDRESS.subscribe?.(heard);
    window.dispatchEvent(new PopStateEvent("popstate"));
    stop?.();
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
