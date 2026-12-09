/**
 * Stackra file contract:
 * Purpose: `SEARCH_FROM_URL_TEMPLATE`, the `app/components/search-from-url.tsx` of a generated Fumadocs site
 *          (STA-3788): on first load, a `?q=` in the address opens the search dialog, so the `SearchAction` the home
 *          page's structured data names (`/?q={search_term_string}`) lands on real results. The dialog reads the same
 *          parameter as its first query (`SEARCH_DIALOG_TEMPLATE`).
 * Boundary: a constant; the emitted component renders nothing and runs once, in the browser only (an effect), so the
 *           prerendered HTML is the same with or without the parameter.
 * Runtime: isomorphic
 * Governing contract: ADR 0514; ADR 0301 (decision 4: the SearchAction); STA-3788.
 */

/** The emitted `app/components/search-from-url.tsx`. */
export const SEARCH_FROM_URL_TEMPLATE = `import { useSearchContext } from "fumadocs-ui/contexts/search";
import { useEffect, useRef } from "react";

/** Opens the search dialog when the page was opened with ?q=. */
export function SearchFromUrl() {
  const { setOpenSearch } = useSearchContext();
  // Once per load: a reader who closes the dialog is not sent back into it.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const query = new URLSearchParams(window.location.search).get("q");
    if (query !== null && query.trim() !== "") setOpenSearch(true);
  }, [setOpenSearch]);
  return null;
}
`;
