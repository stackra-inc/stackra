/**
 * Stackra file contract:
 * Purpose: proves the web DataTable's address state (`hasUrlState`) over an injected address bar: a shared link opens
 *          the list with its search, filter, sort and page (and the address is tidied in place, no new entry); a reload
 *          opens it as it was; a filter, a sort or a page adds an entry and Back undoes it; typing a search replaces the
 *          entry; the app's own keys are kept; the list's starting sort stays out of the address; and a second table on
 *          the page leaves the address alone.
 * Boundary: jsdom with real HeroUI and React Aria; the address is `createMemoryCollectionAddress`, given through
 *           `CollectionAdaptersProvider` as an app's router adapter would be; the test drives the engine as a filter
 *           bar or a search field would.
 * Runtime: browser
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: tests for share, reload
 *          and Back; a second table leaves the address alone); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";
import { act, render, screen } from "@testing-library/react";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import { useEffect, type ReactElement } from "react";

import type { CollectionColumn } from "#contracts/types/collection-column.type";
import type { CollectionController } from "#contracts/types/collection-controller.type";
import type { CollectionFilter } from "#contracts/types/collection-filter.type";
import type { SortDescriptor } from "#contracts/types/sort-descriptor.type";
import { createMemoryCollectionAddress } from "#core/functions/create-memory-collection-address.function";
import type { MemoryCollectionAddress } from "#core/types/memory-collection-address.type";
import { CollectionAdaptersProvider } from "#react/data-table/collection-adapters-provider";
import { DataTable } from "#react/data-table/data-table";
import { useCollection } from "#react/hooks/use-collection";

interface Order {
  readonly id: string;
  readonly number: string;
  readonly customer: string;
  readonly status: string;
}

/** 30 orders: Ada, Grace and Linus in turn; every third one paid. */
const ORDERS: readonly Order[] = Array.from({ length: 30 }, (_, index) => ({
  id: `o${index + 1}`,
  number: `#${String(1001 + index)}`,
  customer: ["Ada", "Grace", "Linus"][index % 3] ?? "",
  status: index % 3 === 0 ? "paid" : "open",
}));

const COLUMNS: readonly CollectionColumn[] = [
  { id: "number", label: "Order", isSortable: true },
  { id: "customer", label: "Customer", isSortable: true },
  { id: "status", label: "Status" },
];

const PAID: CollectionFilter = {
  match: "all",
  conditions: [{ id: "filter:status", field: "status", operator: "equals", value: "paid" }],
};

const icons = defineIconRegistry({
  ellipsis: Ellipsis,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
});

/** The engines the tables drew from, by label, for the tests to drive and read. */
const engines = new Map<string, CollectionController<Order>>();

/** A table of orders on an app's engine, five to a page, its state kept in the address. */
function Orders({
  label = "Orders",
  sort,
}: {
  readonly label?: string;
  readonly sort?: readonly SortDescriptor[];
}) {
  const collection = useCollection<Order>({
    columns: COLUMNS,
    items: ORDERS,
    paging: "page",
    initialState: { pageSize: 5, ...(sort ? { sort } : {}) },
  });
  useEffect(() => {
    engines.set(label, collection);
  });
  return <DataTable label={label} collection={collection} hasUrlState />;
}

const draw = (address: MemoryCollectionAddress, ui: ReactElement = <Orders />) =>
  render(
    <IconRegistryProvider registry={icons}>
      <CollectionAdaptersProvider address={address}>{ui}</CollectionAdaptersProvider>
    </IconRegistryProvider>,
  );

/** The engine of a table. */
const engine = (label = "Orders") => {
  const found = engines.get(label);
  if (!found) throw new Error(`no table ${label}`);
  return found;
};

/** The order numbers drawn, in order. */
const numbersShown = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector("[role=rowheader], [role=gridcell]")?.textContent);

describe("DataTable address state (web)", () => {
  beforeEach(() => {
    engines.clear();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}

        unobserve() {}

        disconnect() {}
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it("opens a shared link with its search, filter, sort and page, and tidies the address in place", () => {
    const address = createMemoryCollectionAddress(
      "?tab=open&q=a&sort=number.desc&page=2&f.status=paid",
    );
    draw(address);
    const { state } = engine();
    expect(state.search).toBe("a");
    expect(state.filter).toEqual(PAID);
    expect(state.sort).toEqual([{ column: "number", direction: "descending" }]);
    expect(state.page).toBe(1);
    // Paid orders whose name holds an "a" (Ada), newest first, five to a page: the second page.
    expect(numbersShown()).toEqual(["#1013", "#1010", "#1007", "#1004", "#1001"]);
    expect(address.entries()).toEqual(["tab=open&q=a&f.status=paid&sort=number.desc&page=2"]);
  });

  it("opens again as it was after a reload", () => {
    const address = createMemoryCollectionAddress();
    const first = draw(address);
    act(() => engine().setFilter(PAID));
    act(() => engine().setPage(1));
    first.unmount();
    engines.clear();
    draw(address);
    expect(engine().state.filter).toEqual(PAID);
    expect(engine().state.page).toBe(1);
  });

  it("adds an entry for a filter, a sort and a page, and Back undoes each", () => {
    const address = createMemoryCollectionAddress();
    draw(address);
    act(() => engine().setFilter(PAID));
    act(() => engine().setSort([{ column: "customer", direction: "ascending" }]));
    act(() => engine().setPage(1));
    expect(address.entries()).toEqual([
      "",
      "f.status=paid",
      "f.status=paid&sort=customer.asc",
      "f.status=paid&sort=customer.asc&page=2",
    ]);
    act(() => void address.back());
    expect(engine().state.page).toBe(0);
    act(() => void address.back());
    expect(engine().state.sort).toEqual([]);
    expect(engine().state.filter).toEqual(PAID);
    act(() => void address.back());
    expect(engine().state.filter).toEqual({ match: "all", conditions: [] });
    expect(numbersShown()).toHaveLength(5);
    // Forward brings the filter back, and the list does not write its way out of the history.
    act(() => void address.forward());
    expect(engine().state.filter).toEqual(PAID);
    expect(address.entries()).toHaveLength(4);
  });

  it("replaces the entry while a search is typed", () => {
    const address = createMemoryCollectionAddress("tab=open");
    draw(address);
    act(() => engine().setSearch("G"));
    act(() => engine().setSearch("Gr"));
    act(() => engine().setSearch("Gra"));
    expect(address.entries()).toEqual(["tab=open&q=Gra"]);
  });

  it("follows a link opened while it is showing", () => {
    const address = createMemoryCollectionAddress();
    draw(address);
    act(() => address.open("q=Linus&page=2"));
    expect(engine().state.search).toBe("Linus");
    expect(engine().state.page).toBe(1);
  });

  it("keeps its own starting sort out of the address, and Back returns to it", () => {
    const address = createMemoryCollectionAddress();
    const start = [{ column: "customer", direction: "ascending" }] as const;
    draw(address, <Orders sort={start} />);
    expect(address.read()).toBe("");
    act(() => engine().setSort([]));
    expect(address.read()).toBe("sort=");
    act(() => void address.back());
    expect(engine().state.sort).toEqual(start);
  });

  it("leaves the address to the first table: a second one keeps its state in memory", () => {
    const address = createMemoryCollectionAddress();
    draw(
      address,
      <>
        <Orders label="Open orders" />
        <Orders label="Paid orders" />
      </>,
    );
    act(() => engine("Paid orders").setSearch("Ada"));
    expect(address.entries()).toEqual([""]);
    expect(engine("Paid orders").state.search).toBe("Ada");
    act(() => engine("Open orders").setFilter(PAID));
    expect(address.read()).toBe("f.status=paid");
    expect(engine("Paid orders").state.filter).toEqual({ match: "all", conditions: [] });
  });
});
