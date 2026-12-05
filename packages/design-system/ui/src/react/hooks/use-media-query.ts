/**
 * Stackra file contract:
 * Purpose: `useMediaQuery(query)`: whether a CSS media query matches the window now, kept up to date as the window
 *          changes (a phone turned, a desktop window narrowed), so a component can switch to its narrow form (the
 *          collapsed Breadcrumbs on a narrow screen, STA-3298).
 * Boundary: reads `window.matchMedia` only, through one listener per query and component. False on the server, and
 *           where the runtime has no `matchMedia` (jsdom, an old browser), so the wide form is the safe default.
 * Runtime: browser
 * Governing contract: STA-3298 (the breadcrumbs collapse on a narrow screen); WCAG 2.2 SC 1.4.10 (reflow).
 */
import { useCallback, useSyncExternalStore } from "react";

/**
 * The media query list of `query`, or undefined where the runtime has none.
 *
 * @param query - a CSS media query, such as `(max-width: 639px)`.
 * @returns the list, or undefined without a window or `matchMedia`.
 */
function listOf(query: string): MediaQueryList | undefined {
  return typeof window === "undefined" || typeof window.matchMedia !== "function"
    ? undefined
    : window.matchMedia(query);
}

/**
 * Whether `query` matches.
 *
 * @param query - a CSS media query, such as `(max-width: 639px)`.
 * @returns true while it matches; false on the server or without `matchMedia`.
 * @example
 * const isNarrow = useMediaQuery("(max-width: 639px)");
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = listOf(query);
      list?.addEventListener("change", onChange);
      return () => list?.removeEventListener("change", onChange);
    },
    [query],
  );
  const matches = useCallback(() => listOf(query)?.matches ?? false, [query]);
  return useSyncExternalStore(subscribe, matches, () => false);
}
