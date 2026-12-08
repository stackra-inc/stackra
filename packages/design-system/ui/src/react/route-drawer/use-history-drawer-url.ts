/**
 * Stackra file contract:
 * Purpose: `useHistoryDrawerUrl()`, the `DrawerUrl` adapter of a page with no router: it reads the search parameters of
 *          `window.location`, replaces them with `history.replaceState` (keeping the entry's state and the hash), and
 *          re-reads them on Back and Forward (`popstate`) and after its own replace.
 * Boundary: the browser's History API only. A page that pushes its own entries with `history.pushState` dispatches a
 *           `popstate` event afterwards so this adapter reads the new address. An app on a router passes an adapter
 *           over that router instead, because a router does not see a `replaceState` it did not make. On the server
 *           the address is empty and nothing is written.
 * Runtime: browser
 * Governing contract: ADR 0317 (decision 2, the route is the state); STA-3051 (written with replace).
 */
import { useMemo, useSyncExternalStore } from "react";

import type { DrawerUrl } from "#react/route-drawer/drawer-url.type";

/** The event this adapter fires after its own replace, so every reader of the address re-reads it. */
const REPLACED = "stackra:drawer-url";

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener("popstate", onChange);
  window.addEventListener(REPLACED, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(REPLACED, onChange);
  };
};

const current = (): string => window.location.search;

const onServer = (): string => "";

/** Replaces the named parameters of the page's address. */
const replaceParams = (changes: Readonly<Record<string, string | null>>): void => {
  const params = new URLSearchParams(window.location.search);
  for (const [name, value] of Object.entries(changes)) {
    if (value === null) params.delete(name);
    else params.set(name, value);
  }
  const query = params.toString();
  const { pathname, hash } = window.location;
  window.history.replaceState(
    window.history.state,
    "",
    `${pathname}${query ? `?${query}` : ""}${hash}`,
  );
  window.dispatchEvent(new Event(REPLACED));
};

/**
 * The address adapter over the browser's History API.
 *
 * @example
 * <DrawerUrlProvider url={useHistoryDrawerUrl()}>{page}</DrawerUrlProvider>
 */
export function useHistoryDrawerUrl(): DrawerUrl {
  const search = useSyncExternalStore(subscribe, current, onServer);
  return useMemo<DrawerUrl>(() => {
    const params = new URLSearchParams(search);
    return { get: (name) => params.get(name), replace: replaceParams };
  }, [search]);
}
