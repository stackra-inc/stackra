/**
 * Stackra file contract:
 * Purpose: `DataTableProps`, the props of the web `DataTable` in `data-table.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); ADR 0165 (UI
 *          contract); ADR 0303 (decision 7); ADR 0313; ADR 0318 (decisions 2 and 4 to 6); ADR 0139 (action UX); WCAG
 *          2.2 SC 1.3.1, 2.4.3, 4.1.2, 4.1.3; owner decision 6 of STA-350 (thin wrappers); STA-3146 (remembered page
 *          size, address state, virtualising above 50 rows, the row order).
 */
import type { ComponentPropsWithoutRef } from "react";
import type { CollectionItem } from "#contracts/types/collection-item.type";
import type { DataTableContractProps } from "#contracts/types/data-table-contract-props.type";
import type { DataTableRows } from "#react/data-table/data-table-rows.type";

/**
 * Props of the web DataTable: the shared contract, the web row tools (`DataTableRows`) and the attributes of its root `div`, passed through. The rows and
 * cells are `items` and `renderCell`, so children are refused.
 */
export type DataTableProps<TItem extends CollectionItem = CollectionItem> =
  DataTableContractProps<TItem> &
    DataTableRows<TItem> &
    Omit<
      ComponentPropsWithoutRef<"div">,
      keyof DataTableContractProps | keyof DataTableRows | "children" | "isVirtualized"
    > & {
      /**
       * Web: whether only the rows in view are drawn (the Table's virtual scrolling), for long lists: the header and
       * the start pins stay stuck, group and detail rows scroll with the rest, and the rows scroll inside `maxHeight`.
       * Left out, the table does it by itself when it draws more than 50 rows; true always, false never.
       */
      readonly isVirtualized?: boolean | undefined;
      /**
       * The key this table's rows per page are remembered under (for example `people`). With it the pager offers 10,
       * 20, 50 and 100 rows (20 to start, or the engine's own size when it is one of them), the table's own engine
       * pages its rows, and the size each person chooses is kept for that person in that organisation: the `scope` of
       * the nearest `CollectionAdaptersProvider`, in its `storage`. Without a scope the choice lasts for the visit.
       */
      readonly pageSizeKey?: string | undefined;
      /**
       * True to keep the search, filters, sort and page in the address bar, so a filtered list can be shared as a link,
       * opens as it was on a reload, and Back undoes a filter. Typing a search replaces the history entry; any other
       * change adds one. The first such table on a page owns the address; any other keeps its state in memory. The
       * address is the nearest `CollectionAdaptersProvider`'s (the app's router), or the browser's own.
       */
      readonly hasUrlState?: boolean | undefined;
      /**
       * Called with the ids of every row the table shows now, in order: all pages, after the search, filters and sort,
       * gathered under their groups when grouped (in server mode, the rows loaded). Called on open and whenever that
       * order changes, so a record pager can step through the rows as they are listed.
       */
      readonly onRowOrderChange?: ((ids: readonly string[]) => void) | undefined;
    };
