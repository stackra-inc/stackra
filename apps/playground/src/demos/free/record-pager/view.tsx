/**
 * Stackra file contract:
 * Purpose: the "view" demo of the web RecordPager: an order list that sorts and filters; an order opens in a drawer
 *          whose header steps through the list as it shows now, with the buttons or J and K.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           The ShortcutProvider an app mounts at its root is mounted here, so J and K work in the preview.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import { ShortcutProvider } from "@stackra/shortcuts/react";
import {
  Button,
  Drawer,
  RecordPager,
  Switch,
  useCatalogueText,
  usePublishListOrder,
} from "@stackra/ui/react";
import { useMemo, useState } from "react";
import { MESSAGES } from "#src/constants/messages.constant";
import { RECORD_PAGER_KEYS } from "#src/demos/free/record-pager/record-pager-keys.constant";

/** The demo's keys. */
const K = RECORD_PAGER_KEYS.record_pager.view;

/** The orders the list shows; names and numbers are sample data. */
const ORDERS = [
  { id: "ORD-1041", customer: "Lina Haddad", items: 3, isOpen: true },
  { id: "ORD-1042", customer: "Omar Farouk", items: 1, isOpen: false },
  { id: "ORD-1043", customer: "Sara Ahmed", items: 6, isOpen: true },
  { id: "ORD-1044", customer: "Yusuf Kaya", items: 2, isOpen: true },
  { id: "ORD-1045", customer: "Maya Chen", items: 4, isOpen: false },
  { id: "ORD-1046", customer: "Daniel Ortiz", items: 5, isOpen: true },
  { id: "ORD-1047", customer: "Noor Saleh", items: 2, isOpen: false },
] as const;

/** RecordPager: step through an order list as it is sorted and filtered now. */
export default function View() {
  const t = useCatalogueText(MESSAGES.en);
  const [byItems, setByItems] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const shown = useMemo(
    () =>
      ORDERS.filter((order) => !openOnly || order.isOpen).toSorted((a, b) =>
        byItems ? b.items - a.items : a.customer.localeCompare(b.customer),
      ),
    [byItems, openOnly],
  );
  const ids = useMemo(() => shown.map((order) => order.id), [shown]);
  // The list publishes the order it shows now; the drawer's pager reads it under the same key.
  usePublishListOrder("demo-orders", ids);
  const order = ORDERS.find((one) => one.id === openId);
  return (
    <ShortcutProvider>
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-4">
          <Switch label={t(K.by_items)} value={byItems} onChange={setByItems} />
          <Switch label={t(K.open_only)} value={openOnly} onChange={setOpenOnly} />
        </div>
        <ul aria-label={t(K.list)} className="grid gap-1">
          {shown.map((one) => (
            <li key={one.id}>
              <Button variant="ghost" onPress={() => setOpenId(one.id)}>
                {`${one.customer} · ${one.id}`}
              </Button>
            </li>
          ))}
        </ul>
        <Drawer
          isOpen={order !== undefined}
          onOpenChange={(isOpen) => {
            if (!isOpen) setOpenId(null);
          }}
        >
          <Drawer.Header>
            <Drawer.Title>{order?.customer}</Drawer.Title>
            <Drawer.Description>{order?.id}</Drawer.Description>
            <RecordPager list="demo-orders" recordId={openId} onMove={setOpenId} />
            <Drawer.Close label={t(K.close)} />
          </Drawer.Header>
          <Drawer.Body>
            <p>{order?.isOpen ? t(K.open) : t(K.paid)}</p>
            <p>{t(K.items, { count: order?.items ?? 0 })}</p>
          </Drawer.Body>
        </Drawer>
      </div>
    </ShortcutProvider>
  );
}
