/**
 * Stackra file contract:
 * Purpose: proves the web DataTable's remembered page size (`pageSizeKey`): it starts on 20 rows, offers 10, 20, 50
 *          and 100, keeps a person's choice for that person in that organisation (another person, or the same person
 *          in another organisation, gets their own), brings the choice back on the next visit, ignores a stored value
 *          it does not offer, remembers nothing without a scope (a shared device), starts an app's engine on its own
 *          size when that size is offered, and keeps working when the storage refuses.
 * Boundary: jsdom with real HeroUI and React Aria; the storage is a map the test reads.
 * Runtime: browser
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: page sizes of 10, 20,
 *          50 and 100, 20 by default, remembered for each person in each organisation); ADR 0022 (test placement).
 */
// @vitest-environment jsdom
import { defineIconRegistry } from "@stackra/icons";
import { IconRegistryProvider } from "@stackra/icons/react";
import { act, render, screen, within } from "@testing-library/react";
import { ChevronLeft, ChevronRight, Ellipsis } from "lucide-react";
import type { ReactElement } from "react";

import type { CollectionColumn } from "#contracts/types/collection-column.type";
import type { CollectionMemoryStorage } from "#contracts/types/collection-memory-storage.type";
import { pageSizeMemoryKeyOf } from "#core/functions/page-size-memory-key-of.function";
import { CollectionAdaptersProvider } from "#react/data-table/collection-adapters-provider";
import { DataTable } from "#react/data-table/data-table";
import { useCollection } from "#react/hooks/use-collection";

const press = (element: HTMLElement) => act(() => element.click());

interface Order {
  readonly id: string;
  readonly number: string;
}

/** 120 orders: more than the biggest page. */
const ORDERS: readonly Order[] = Array.from({ length: 120 }, (_, index) => ({
  id: `o${index + 1}`,
  number: `#${1001 + index}`,
}));

const COLUMNS: readonly CollectionColumn[] = [{ id: "number", label: "Order" }];

const icons = defineIconRegistry({
  ellipsis: Ellipsis,
  "chevron-left": ChevronLeft,
  "chevron-right": ChevronRight,
});

const draw = (ui: ReactElement) =>
  render(<IconRegistryProvider registry={icons}>{ui}</IconRegistryProvider>);

/** A storage the test can read, as an app's own driver would be. */
function mapStorage(entries: Readonly<Record<string, string>> = {}): {
  readonly map: Map<string, string>;
  readonly storage: CollectionMemoryStorage;
} {
  const map = new Map(Object.entries(entries));
  return {
    map,
    storage: {
      getItem: (key) => map.get(key) ?? null,
      setItem: (key, value) => {
        map.set(key, value);
      },
    },
  };
}

/** The table of orders, every row drawn, for one person in one organisation. */
const table = (scope: string | null, storage: CollectionMemoryStorage) => (
  <CollectionAdaptersProvider scope={scope} storage={storage}>
    <DataTable
      label="Orders"
      items={ORDERS}
      columns={COLUMNS}
      pageSizeKey="orders"
      isVirtualized={false}
    />
  </CollectionAdaptersProvider>
);

/** How many order rows are drawn (the header row left out). */
const rowsShown = () => screen.getAllByRole("row").length - 1;

/** Chooses a size in the pager's "Rows per page" select. */
const choose = (size: string) => {
  press(screen.getByRole("button", { name: /Rows per page/ }));
  press(within(screen.getByRole("listbox")).getByRole("option", { name: size }));
};

describe("DataTable page size (web)", () => {
  beforeEach(() => {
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

  it("starts on 20 rows and offers 10, 20, 50 and 100", () => {
    const { storage } = mapStorage();
    draw(table("ada.acme", storage));
    expect(rowsShown()).toBe(20);
    press(screen.getByRole("button", { name: /Rows per page/ }));
    expect(
      within(screen.getByRole("listbox"))
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["10", "20", "50", "100"]);
  });

  it("keeps a choice for the person in the organisation, and gives another person or organisation their own", () => {
    const { map, storage } = mapStorage();
    const { rerender, unmount } = draw(table("ada.acme", storage));
    choose("50");
    expect(rowsShown()).toBe(50);
    expect(map.get(pageSizeMemoryKeyOf("ada.acme", "orders"))).toBe("50");
    const swap = (scope: string) =>
      rerender(
        <IconRegistryProvider registry={icons}>{table(scope, storage)}</IconRegistryProvider>,
      );
    swap("grace.acme");
    expect(rowsShown()).toBe(20);
    choose("10");
    expect(rowsShown()).toBe(10);
    swap("ada.globex");
    expect(rowsShown()).toBe(20);
    swap("ada.acme");
    expect(rowsShown()).toBe(50);
    unmount();
    // The next visit: a new table finds the choice.
    draw(table("grace.acme", storage));
    expect(rowsShown()).toBe(10);
  });

  it("ignores a stored value it does not offer", () => {
    for (const stored of ["25", "1000", "fifty", ""]) {
      const { storage } = mapStorage({ [pageSizeMemoryKeyOf("ada.acme", "orders")]: stored });
      const { unmount } = draw(table("ada.acme", storage));
      expect(rowsShown()).toBe(20);
      unmount();
    }
  });

  it("remembers nothing without a scope, so a shared device shows no one's choice", () => {
    const { map, storage } = mapStorage();
    const { unmount } = draw(table(null, storage));
    choose("100");
    expect(rowsShown()).toBe(100);
    expect(map.size).toBe(0);
    unmount();
    draw(table(null, storage));
    expect(rowsShown()).toBe(20);
  });

  it("keeps working for the visit when the storage refuses", () => {
    const refusing: CollectionMemoryStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    draw(table("ada.acme", refusing));
    expect(rowsShown()).toBe(20);
    choose("50");
    expect(rowsShown()).toBe(50);
  });

  it("starts an app's engine on its own size when that size is offered", () => {
    const { storage } = mapStorage();
    function Orders() {
      const collection = useCollection<Order>({
        columns: COLUMNS,
        items: ORDERS,
        paging: "page",
        initialState: { pageSize: 50 },
      });
      return (
        <CollectionAdaptersProvider scope="ada.acme" storage={storage}>
          <DataTable
            label="Orders"
            collection={collection}
            pageSizeKey="orders"
            isVirtualized={false}
          />
        </CollectionAdaptersProvider>
      );
    }
    draw(<Orders />);
    expect(rowsShown()).toBe(50);
  });
});
