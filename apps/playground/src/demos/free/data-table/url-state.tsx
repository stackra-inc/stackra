/**
 * Stackra file contract:
 * Purpose: the "url-state" demo of the web Data table: the search, a filter, the sort and the page kept in the address,
 *          opened from a shared link (paid orders, the biggest first). The address is drawn above the table with Back
 *          and Forward: a filter, a sort or a page adds an entry Back undoes; typing replaces the entry.
 * Boundary: a demo with no props, @stackra/ui and local state only. The address is a memory address bar the demo
 *           holds, given as an app's router adapter would be, so the playground's own address is never touched. The
 *           same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); STA-3146 (owner plan "Tanel UI:
 *          components and patterns", S5, 2026-12-08); ADR 0060 (light, dark, RTL).
 */
import { createMemoryCollectionAddress, quickFilterIdOf } from "@stackra/ui";
import type { CollectionAddress, CollectionColumn, CollectionFilter } from "@stackra/ui/contracts";
import {
  Button,
  CollectionAdaptersProvider,
  DataTable,
  SearchField,
  Switch,
  Text,
  useCatalogueText,
  useCollection,
} from "@stackra/ui/react";
import { useMemo, useState } from "react";
import { MESSAGES } from "#src/constants/messages.constant";
import { DATA_TABLE_KEYS } from "#src/demos/free/data-table/data-table-keys.constant";

/** The demo's keys. */
const K = DATA_TABLE_KEYS.data_table;

/** One order of the samples. */
interface Order {
  readonly id: string;
  readonly order: string;
  readonly customer: string;
  readonly status: "Paid" | "Pending" | "Refunded";
  readonly total: number;
}

const CUSTOMERS = ["Ada Lovelace", "Grace Hopper", "Linus Torvalds", "Margaret Hamilton"] as const;

const STATUSES = ["Paid", "Pending", "Refunded"] as const;

/** A fixed list of orders: the same rows on every load. */
const ORDERS: readonly Order[] = Array.from({ length: 24 }, (_, index) => ({
  id: `ord-${1001 + index}`,
  order: `#${1001 + index}`,
  customer: CUSTOMERS[index % CUSTOMERS.length] ?? "",
  status: STATUSES[index % STATUSES.length] ?? "Paid",
  total: ((index * 37) % 90) + 10,
}));

/** The quick filter "status is Paid". */
const PAID_ONLY: CollectionFilter = {
  match: "all",
  conditions: [
    { id: quickFilterIdOf("status"), field: "status", operator: "equals", value: "Paid" },
  ],
};

/** No filter. */
const ALL: CollectionFilter = { match: "all", conditions: [] };

/** The orders, five to a page, with a search field and a "Paid only" switch writing to the engine. */
function Orders() {
  const t = useCatalogueText(MESSAGES.en);
  const columns: readonly CollectionColumn[] = [
    { id: "order", label: t(K.column_order), isSortable: true },
    { id: "customer", label: t(K.column_customer), isSortable: true },
    { id: "status", label: t(K.column_status) },
    { id: "total", label: t(K.column_total), isSortable: true, align: "end" },
  ];
  const collection = useCollection({
    columns,
    items: ORDERS,
    paging: "page",
    initialState: { pageSize: 5 },
  });
  const { search, filter } = collection.state;
  const isPaidOnly = filter.conditions.some((condition) => condition.field === "status");
  return (
    <DataTable
      label={t(K.address_label)}
      collection={collection}
      headingLevel={3}
      hasUrlState
      filterBar={
        <div className="flex flex-wrap items-end gap-3">
          <SearchField
            aria-label={t(K.search_label)}
            value={search}
            onChange={collection.setSearch}
          />
          <Switch
            label={t(K.paid_only)}
            value={isPaidOnly}
            onChange={(isOn) => collection.setFilter(isOn ? PAID_ONLY : ALL)}
          />
        </div>
      }
    />
  );
}

/** Data table: Search, filters, sort and page in the address. */
export default function UrlState() {
  const t = useCatalogueText(MESSAGES.en);
  // A shared link: paid orders, the biggest total first.
  const [bar] = useState(() => createMemoryCollectionAddress("f.status=Paid&sort=total.desc"));
  const [, redraw] = useState(0);
  // The app's router adapter; here the demo's own address bar, drawn again whenever the list writes to it.
  const address = useMemo<CollectionAddress>(
    () => ({
      read: bar.read,
      subscribe: bar.subscribe,
      write: (query, options) => {
        bar.write(query, options);
        redraw((count) => count + 1);
      },
    }),
    [bar],
  );
  const query = bar.read();
  const step = (move: () => boolean) => {
    move();
    redraw((count) => count + 1);
  };
  return (
    <div className="grid gap-3">
      <Text tone="muted">{t(K.address_hint)}</Text>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onPress={() => step(bar.back)}>
          {t(K.address_back)}
        </Button>
        <Button variant="secondary" size="sm" onPress={() => step(bar.forward)}>
          {t(K.address_forward)}
        </Button>
        <Text className="min-w-0 break-all">
          {t(K.address_bar, { query: query === "" ? t(K.none) : `?${query}` })}
        </Text>
      </div>
      <CollectionAdaptersProvider address={address}>
        <Orders />
      </CollectionAdaptersProvider>
    </div>
  );
}
