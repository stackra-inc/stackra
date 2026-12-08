---
"@stackra/ui": minor
---

`DataTable` remembers each person's rows per page and can keep its state in the address bar (STA-3146).

- `pageSizeKey="people"` offers 10, 20, 50 and 100 rows per page (20 to start, or the engine's own size when it is
  one of them) and keeps the choice for each person in each organisation: the `scope` and `storage` of the new
  `CollectionAdaptersProvider`. Without a scope nothing is read or written, so a shared device never shows one person's
  choice to another. The table's own engine pages its rows when `pageSizeKey` is set. The pager's "Rows per page"
  select reuses the existing `pagination.per_page` words, so no new words were added.
- `hasUrlState` keeps the search, filters, sort and page in the address, as `?q=ada&f.status=paid&sort=name.asc&page=2`
  (quick filters as `f.<column>`, any other rule tree whole as `filter`): a filtered list can be shared as a link,
  opens as it was on a reload, and Back undoes a filter. Typing replaces the history entry; any other change adds one.
  The first such table on a page owns the address; others keep their state in memory; the app's own keys are kept.
  The router is injected as a `CollectionAddress` (`read`, `write(query, { replace })`, optional `subscribe`) through
  `CollectionAdaptersProvider`; `WINDOW_COLLECTION_ADDRESS` is the browser default and
  `createMemoryCollectionAddress` serves tests and demos.
- `onRowOrderChange(ids)` hears the ids of every row shown, across the pages, in the order of the visible sort,
  filters, search and grouping, so a record pager can step through them. `useCollection` now returns `matchedRows`
  (every matching row, sorted, before paging).
- A `DataTable` left without `isVirtualized` now draws only the rows in view when it draws more than 50 rows
  (`VIRTUALIZE_ABOVE`); pass `isVirtualized={false}` to keep every row in the page. `DataView` is unchanged.
- New for any list on the engine: `usePageSizeMemory`, `useCollectionAddress`, `useRowOrderChange`; from
  `@stackra/ui`: `PAGE_SIZES`, `DEFAULT_PAGE_SIZE`, `VIRTUALIZE_ABOVE`, `WINDOW_COLLECTION_ADDRESS`,
  `LOCAL_COLLECTION_MEMORY_STORAGE`, `collectionAddressOf`, `collectionAddressWith`, `createMemoryCollectionAddress`
  and `rowOrderOf`; from `@stackra/ui/contracts`: `CollectionAdapters`, `CollectionAddress`, `CollectionAddressState`
  and `CollectionMemoryStorage`.
