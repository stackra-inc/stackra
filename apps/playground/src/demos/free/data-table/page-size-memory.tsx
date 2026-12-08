/**
 * Stackra file contract:
 * Purpose: the "page-size-memory" demo of the web Data table: rows per page (10, 20, 50 or 100, 20 to start)
 *          remembered for each person in each organisation. Choose a size, then switch the person or the
 *          organisation: each pair keeps its own choice.
 * Boundary: a demo with no props, @stackra/ui and local state only; the choices are kept in a store the demo holds,
 *           as an app's own storage adapter would, so nothing is written to the browser. The same file is the preview
 *           and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); STA-3146 (owner plan "Tanel UI:
 *          components and patterns", S5, 2026-12-08); ADR 0060 (light, dark, RTL).
 */
import type { CollectionColumn, CollectionMemoryStorage } from "@stackra/ui/contracts";
import {
  CollectionAdaptersProvider,
  DataTable,
  Select,
  Text,
  useCatalogueText,
} from "@stackra/ui/react";
import { useState } from "react";
import { MESSAGES } from "#src/constants/messages.constant";
import { DATA_TABLE_KEYS } from "#src/demos/free/data-table/data-table-keys.constant";

/** The demo's keys. */
const K = DATA_TABLE_KEYS.data_table;

/** The people and organisations of the sample (names, not words). */
const PEOPLE = ["Ada", "Grace"] as const;
const ORGANISATIONS = ["Acme", "Globex"] as const;

/** One order of the samples. */
interface Order {
  readonly id: string;
  readonly order: string;
  readonly customer: string;
}

const CUSTOMERS = ["Ada Lovelace", "Grace Hopper", "Linus Torvalds", "Margaret Hamilton"] as const;

/** 120 fixed orders, more than the biggest page. */
const ORDERS: readonly Order[] = Array.from({ length: 120 }, (_, index) => ({
  id: `ord-${1001 + index}`,
  order: `#${1001 + index}`,
  customer: CUSTOMERS[index % CUSTOMERS.length] ?? "",
}));

/** Data table: Rows per page, remembered. */
export default function PageSizeMemory() {
  const t = useCatalogueText(MESSAGES.en);
  const [person, setPerson] = useState<string>(PEOPLE[0]);
  const [organisation, setOrganisation] = useState<string>(ORGANISATIONS[0]);
  // The app's own store: a map the demo holds, so the choices last while the page is open.
  const [storage] = useState<CollectionMemoryStorage>(() => {
    const kept = new Map<string, string>();
    return {
      getItem: (key) => kept.get(key) ?? null,
      setItem: (key, value) => {
        kept.set(key, value);
      },
    };
  });
  const columns: readonly CollectionColumn[] = [
    { id: "order", label: t(K.column_order) },
    { id: "customer", label: t(K.column_customer) },
  ];
  return (
    <div className="grid gap-3">
      <Text tone="muted">{t(K.memory_hint)}</Text>
      <div className="flex flex-wrap gap-3">
        <Select
          label={t(K.memory_person)}
          isFullWidth={false}
          items={PEOPLE.map((name) => ({ id: name, label: name }))}
          value={person}
          onChange={(key) => {
            if (key) setPerson(key);
          }}
        />
        <Select
          label={t(K.memory_organisation)}
          isFullWidth={false}
          items={ORGANISATIONS.map((name) => ({ id: name, label: name }))}
          value={organisation}
          onChange={(key) => {
            if (key) setOrganisation(key);
          }}
        />
      </div>
      {/* The scope names the person in the organisation; the table keeps its choice under it. */}
      <CollectionAdaptersProvider scope={`${person}.${organisation}`} storage={storage}>
        <DataTable
          label={t(K.memory_label)}
          items={ORDERS}
          columns={columns}
          pageSizeKey="orders"
          headingLevel={3}
        />
      </CollectionAdaptersProvider>
    </div>
  );
}
