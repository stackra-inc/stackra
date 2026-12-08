/**
 * Stackra file contract:
 * Purpose: `DrawerUrl`, the adapter that hands the drawers addressed by the URL the address they keep their state in:
 *          read one search parameter, and replace some (the history entry is replaced, never pushed, so Back leaves
 *          the drawer instead of walking back through its steps and layers). An app builds one over its router and
 *          passes it to `DrawerUrlProvider`; `useHistoryDrawerUrl()` is the one for a page with no router.
 * Boundary: types only. `@stackra/ui` imports no router: the adapter is the seam.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0317 (decision 2, the route is the state); STA-3051
 *          (the URL owns the state; written with replace).
 */

/** Reads and replaces the search parameters of the page's address. */
export interface DrawerUrl {
  /** The value of the search parameter `name`, or null when the address has none. */
  readonly get: (name: string) => string | null;
  /**
   * Sets each named search parameter to its value, or removes it for null, keeping every other parameter, and
   * replaces the history entry.
   */
  readonly replace: (changes: Readonly<Record<string, string | null>>) => void;
}
