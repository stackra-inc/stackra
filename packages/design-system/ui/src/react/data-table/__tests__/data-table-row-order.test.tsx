/**
 * Stackra file contract:
 * Purpose: proves the web DataTable tells `onRowOrderChange` the ids of every row it shows, across all pages, in the
 *          order of the visible sort, filters and search (gathered under their groups when grouped), once on open and
 *          again only when that order changes; and that a long list draws only the rows in view by itself (1,000 rows
 *          draw well under 60) while `isVirtualized={false}` keeps every row in the page.
 * Boundary: jsdom with real HeroUI and React Aria; jsdom lays nothing out, so the scroll area is given a size, as the
 *           Table's own virtual-scrolling test does.
 * Runtime: browser
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: the published row
 *          order matches the visible sort and filters; a list of 1,000 rows draws only the rows on screen); ADR 0022
 *          (test placement).
 */
// @vitest-environment jsdom
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";
import { act, render, screen, within } from "@testing-library/react";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import { useEffect, type ReactElement } from "react";

import type { CollectionColumn } from "#contracts/types/collection-column.type";
import type { CollectionController } from "#contracts/types/collection-controller.type";
import { DataTable } from "#react/data-table/data-table";
import { useCollection } from "#react/hooks/use-collection";

interface Order {
  readonly id: string;
  readonly customer: string;
  readonly city: string;
  readonly status: string;
}

const ORDERS: readonly Order[] = [
  { id: "o1", customer: "Linus", city: "Doha", status: "paid" },
  { id: "o2", customer: "Ada", city: "Dubai", status: "open" },
  { id: "o3", customer: "Grace", city: "Doha", status: "paid" },
  { id: "o4", customer: "Margaret", city: "Riyadh", status: "open" },
  { id: "o5", customer: "Alan", city: "Dubai", status: "paid" },
];

const COLUMNS: readonly CollectionColumn[] = [
  { id: "customer", label: "Customer", isSortable: true },
  { id: "city", label: "City" },
  { id: "status", label: "Status" },
];

const icons = defineIconRegistry({
  ellipsis: Ellipsis,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
});

const draw = (ui: ReactElement) =>
  render(<IconRegistryProvider registry={icons}>{ui}</IconRegistryProvider>);

/** The engine the table drew from, for the test to drive. */
const seen: { current: CollectionController<Order> | undefined } = { current: undefined };

/** Orders on an app's engine, two to a page, telling `onOrder` their order. */
function Orders({ onOrder }: { readonly onOrder: (ids: readonly string[]) => void }) {
  const collection = useCollection<Order>({
    columns: COLUMNS,
    items: ORDERS,
    paging: "page",
    initialState: { pageSize: 2 },
  });
  useEffect(() => {
    seen.current = collection;
  });
  return (
    <DataTable
      label="Orders"
      collection={collection}
      selectionMode="multiple"
      onRowOrderChange={onOrder}
    />
  );
}

/** The engine, once the table has drawn. */
const engine = () => {
  if (!seen.current) throw new Error("the table has not drawn");
  return seen.current;
};

describe("DataTable row order and long lists (web)", () => {
  beforeEach(() => {
    seen.current = undefined;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}

        unobserve() {}

        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("tells the order of every row across the pages, as sorted, filtered and searched, and only when it changes", () => {
    const onOrder = vi.fn();
    draw(<Orders onOrder={onOrder} />);
    expect(onOrder).toHaveBeenCalledTimes(1);
    expect(onOrder).toHaveBeenLastCalledWith(["o1", "o2", "o3", "o4", "o5"]);

    act(() => engine().setSort([{ column: "customer", direction: "ascending" }]));
    expect(onOrder).toHaveBeenLastCalledWith(["o2", "o5", "o3", "o1", "o4"]);

    act(() =>
      engine().setFilter({
        match: "all",
        conditions: [{ id: "filter:status", field: "status", operator: "equals", value: "paid" }],
      }),
    );
    expect(onOrder).toHaveBeenLastCalledWith(["o5", "o3", "o1"]);
    const calls = onOrder.mock.calls.length;

    // A page, a selection or a size moves no row: nothing new is told.
    act(() => engine().setPage(1));
    act(() => engine().setSelection(["o1"]));
    act(() => engine().setPageSize(1));
    expect(onOrder).toHaveBeenCalledTimes(calls);

    act(() => engine().setSearch("Grace"));
    expect(onOrder).toHaveBeenLastCalledWith(["o3"]);
    expect(onOrder).toHaveBeenCalledTimes(calls + 1);
  });

  it("gathers the order under the groups when the rows are grouped", () => {
    const onOrder = vi.fn();
    draw(<Orders onOrder={onOrder} />);
    act(() => engine().setGroupBy("city"));
    expect(onOrder).toHaveBeenLastCalledWith(["o1", "o3", "o2", "o5", "o4"]);
  });

  it("draws only the rows in view of a 1,000-row list by itself, and every row when told not to", () => {
    for (const key of ["clientWidth", "offsetWidth"] as const)
      vi.spyOn(HTMLElement.prototype, key, "get").mockReturnValue(800);
    for (const key of ["clientHeight", "offsetHeight"] as const)
      vi.spyOn(HTMLElement.prototype, key, "get").mockReturnValue(400);
    const many = Array.from({ length: 1000 }, (_, index) => ({
      id: `r${index}`,
      customer: `Customer ${index}`,
      city: "Doha",
      status: "open",
    }));
    const { unmount } = draw(
      <DataTable label="Many orders" items={many} columns={COLUMNS} maxHeight="400px" />,
    );
    const grid = screen.getByRole("grid", { name: "Many orders" });
    expect(grid.getAttribute("aria-rowcount")).toBe("1001");
    const drawn = within(grid).getAllByRole("row").length;
    expect(drawn).toBeGreaterThan(1);
    expect(drawn).toBeLessThan(60);
    unmount();

    draw(
      <DataTable
        label="Sixty orders"
        items={many.slice(0, 60)}
        columns={COLUMNS}
        isVirtualized={false}
      />,
    );
    expect(
      within(screen.getByRole("grid", { name: "Sixty orders" })).getAllByRole("row"),
    ).toHaveLength(61);
  });
});
