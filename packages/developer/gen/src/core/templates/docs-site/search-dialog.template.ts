/**
 * Stackra file contract:
 * Purpose: `SEARCH_DIALOG_TEMPLATE`, the `app/components/search.tsx` of a generated Fumadocs site: the search dialog
 *          over the static index the browser downloads from `/api/search`. Opened from a `?q=` address (the home
 *          page's SearchAction, `SEARCH_FROM_URL_TEMPLATE`), it starts on that query (STA-3788).
 * Boundary: a constant.
 * Runtime: isomorphic
 * Governing contract: ADR 0514; STA-2026 (research R6: built-in static search, no third party); STA-3788.
 */

/** The emitted `app/components/search.tsx`. */
export const SEARCH_DIALOG_TEMPLATE = `import { useStaticSearch } from "fumadocs-core/search/client";
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from "fumadocs-ui/components/dialog/search";
import { useEffect, useRef } from "react";

export default function StaticSearchDialog(props: SharedProps) {
  const search = useStaticSearch({});
  const { onSearchChange } = search;
  // A ?q= address (the home page's SearchAction) is the dialog's first query, set once: later renders never reset
  // what the reader types.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    const query = new URLSearchParams(window.location.search).get("q");
    if (query !== null && query.trim() !== "") onSearchChange(query);
  }, [onSearchChange]);
  return (
    <SearchDialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  );
}
`;
