/**
 * Stackra file contract:
 * Purpose: `swapPathId(pathname, from, to)`, the same route for another record: every path segment that is exactly
 *          `from` becomes `to`, so a route drawer (`/people/p1/edit`) can step to the next record (`/people/p2/edit`)
 *          with the app's own router.
 * Boundary: pure string work on the path only; the query and hash are the caller's to keep. Whole segments only:
 *           `p1` never matches inside `p12`.
 * Runtime: isomorphic
 * Governing contract: STA-3747 (plan S4, owner approval 2026-12-08: the router is the app's, passed in as `onMove`).
 */

/**
 * `pathname` with the record `from` swapped for `to`.
 *
 * @param pathname - the current path, such as `/people/p1/edit`.
 * @param from - the id of the record shown now.
 * @param to - the id of the record to show.
 * @returns the path of the same route for `to`.
 * @example
 * swapPathId("/people/p1/edit", "p1", "p2"); // "/people/p2/edit"
 */
export function swapPathId(pathname: string, from: string, to: string): string {
  return pathname
    .split("/")
    .map((segment) => (segment === from ? to : segment))
    .join("/");
}
