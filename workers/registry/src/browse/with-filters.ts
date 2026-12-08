/**
 * Stackra file contract:
 * Purpose: `withFilters`: a browser path with its `?q=` and `?kind=` filters set when they have a value, for kind tabs,
 *          chips and the language switch.
 * Boundary: pure; values are URL-encoded here and HTML-escaped by the caller.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); STA-3774.
 */

/**
 * A path with `?q=` and `?kind=` set when they have a value.
 *
 * @example
 * withFilters("/@stackra", "", "skill"); // "/@stackra?kind=skill"
 */
export function withFilters(path: string, query: string, kind: string | null): string {
  const params = new URLSearchParams();
  if (query !== "") params.set("q", query);
  if (kind !== null) params.set("kind", kind);
  const search = params.toString();
  return search === "" ? path : `${path}?${search}`;
}
