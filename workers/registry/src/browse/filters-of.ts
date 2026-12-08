/**
 * Stackra file contract:
 * Purpose: `filtersOf`: the `?q=` (free text) and `?kind=` (one item kind) filters of a browser URL, read safely.
 * Boundary: pure. The text is trimmed and cut at 100 characters; a kind that is not lower-case letters, digits and
 *           dashes is ignored, so a filter can never carry markup into a link.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 11); STA-1608; STA-3774.
 */

/** A `?kind=` value: lower-case letters, digits and dashes; anything else is ignored. */
const KIND = /^[a-z][a-z0-9-]{0,31}$/;

/**
 * The `?q=` and `?kind=` of a browser URL.
 *
 * @example
 * filtersOf(new URL("https://npm.figentra.com/?q=%20core%20&kind=skill")); // { query: "core", kind: "skill" }
 */
export function filtersOf(url: URL): { readonly query: string; readonly kind: string | null } {
  const kind = url.searchParams.get("kind") ?? "";
  return {
    query: (url.searchParams.get("q") ?? "").trim().slice(0, 100),
    kind: KIND.test(kind) ? kind : null,
  };
}
