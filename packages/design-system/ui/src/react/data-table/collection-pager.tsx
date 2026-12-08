/**
 * Stackra file contract:
 * Purpose: `CollectionPager`, the one pager of the data family: `CursorPagination` over a `useCollection` engine's
 *          `page` or `cursor` paging (Next is the next page or `loadMore`, Previous goes back a page and its cursor);
 *          numbered pages say "Page 2 of 5". Given `pageSizes`, a "Rows per page" select stands at its start.
 * Boundary: internal; draws nothing for `none` or `infinite` paging (infinite loads at the end of the view), or when
 *           there is only one page and no size to choose. The select shows while the rows could fill more than the
 *           smallest page, so a person who chose 100 can always come back to 10. DataView draws it for every layout;
 *           DataTable and DataGrid only when standalone.
 * Runtime: browser
 * Governing contract: ADR 0505 (one pager); ADR 0313 (decisions 3 and 4); STA-3146 (owner plan "Tanel UI: components
 *          and patterns", S5, 2026-12-08: page sizes of 10, 20, 50 and 100).
 */
import type { ReactElement } from "react";

import type { CollectionController } from "#contracts/types/collection-controller.type";
import type { CollectionItem } from "#contracts/types/collection-item.type";
import { COLLECTION_KEYS } from "#core/constants/collection-keys.constant";
import { DISPLAY_KEYS } from "#core/constants/display-keys.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { CursorPagination } from "#react/cursor-pagination/cursor-pagination";
import { useNumberFormat } from "#react/hooks/use-number-format";
import { useUiText } from "#react/hooks/use-ui-text";
import { Select } from "#react/select/select";

/** No sizes to choose. */
const NO_SIZES: readonly number[] = Object.freeze([]);

/** The pager of an engine's pages. */
export function CollectionPager<TItem extends CollectionItem = CollectionItem>({
  collection,
  label,
  paginationLabel,
  pageSizes = NO_SIZES,
  onPageSizeChange,
}: {
  /** The engine whose pages are walked. */
  readonly collection: CollectionController<TItem>;
  /** The name of the records, for the landmark's name. */
  readonly label: string;
  /** The landmark's name; defaults to the label and the word "pagination". */
  readonly paginationLabel?: string | undefined;
  /** The rows per page a person may choose; left out or empty, no select. */
  readonly pageSizes?: readonly number[] | undefined;
  /** Called with the size chosen; defaults to the engine's `setPageSize`. */
  readonly onPageSizeChange?: ((pageSize: number) => void) | undefined;
}): ReactElement | null {
  const t = useUiText();
  const format = useNumberFormat();
  const { paging, state, hasMore } = collection;
  const hasPrevious = state.page > 0;
  const isPaged = paging === "page" || paging === "cursor";
  const smallest = pageSizes.length > 0 ? Math.min(...pageSizes) : Number.POSITIVE_INFINITY;
  const hasSizes =
    isPaged && (hasMore || hasPrevious || collection.totalCount > smallest) && pageSizes.length > 0;
  const pager =
    isPaged && (hasMore || hasPrevious) ? (
      <CursorPagination
        label={paginationLabel ?? t(UI_KEYS.ui.data_table.pagination, { label })}
        hasMore={hasMore}
        hasPrevious={hasPrevious}
        onNext={() =>
          paging === "page" ? collection.setPage(state.page + 1) : collection.loadMore()
        }
        onPrevious={() => collection.setPage(state.page - 1)}
        count={collection.rows.length}
        // Numbered pages say where the reader is; a cursor knows no total, so it counts the rows shown.
        {...(paging === "page"
          ? {
              countLabel: () =>
                t(COLLECTION_KEYS.ui.collection.page_of, {
                  page: state.page + 1,
                  count: collection.pageCount,
                }),
            }
          : {})}
        isLoading={collection.isLoading && collection.rows.length > 0}
      />
    ) : null;
  if (!hasSizes) return pager;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <Select
        label={t(DISPLAY_KEYS.ui.pagination.per_page)}
        isFullWidth={false}
        items={pageSizes.map((size) => ({ id: String(size), label: format(size) }))}
        value={String(state.pageSize)}
        onChange={(key) => {
          if (key === null) return;
          const size = Number(key);
          if (onPageSizeChange) onPageSizeChange(size);
          else collection.setPageSize(size);
        }}
      />
      {pager}
    </div>
  );
}
