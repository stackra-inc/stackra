/**
 * Stackra file contract:
 * Purpose: the "assistant" demo of the web data-view: DataView with the assistant in its toolbar: filter and sort in words, summarise, fill a column into the grid's save (offline mock).
 * Boundary: a demo with no props: @stackra/ui, @stackra/ai's offline mock client and local state only; every word
 *           from the catalogue. The same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0507 (Ask AI).
 */
import { createMockAssistantClient, AssistantProvider } from "@stackra/ai/react";
import { DataView, useCatalogueText, useCollection } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { DATA_VIEW_KEYS } from "#src/demos/free/data-view/data-view-keys.constant";
import { useGulfOrders } from "#src/demos/free/data-view/use-gulf-orders";

/** The demo's keys. */
const K = DATA_VIEW_KEYS.data_view;
/** The offline client: plain rules, no keys, no network. */
const CLIENT = createMockAssistantClient();

/** Data view: Ask AI. */
export default function Assistant() {
  const t = useCatalogueText(MESSAGES.en);
  const { orders, columns, renderCell } = useGulfOrders(24);
  const collection = useCollection({
    items: orders,
    columns,
    paging: "page",
    initialState: { pageSize: 8 },
  });
  return (
    <AssistantProvider client={CLIENT} screen="orders" screenLabel={t(K.assistant_screen)}>
      <DataView
        label={t(K.assistant_label)}
        collection={collection}
        renderCell={renderCell}
        selectionMode="multiple"
        onGridSave={() => undefined}
      />
    </AssistantProvider>
  );
}
