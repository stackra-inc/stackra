/**
 * Stackra file contract:
 * Purpose: the "view" demo of the native RecordPager: an order header that steps through the list it was opened from.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import { RecordPager, Text, useCatalogueText, usePublishListOrder } from "@stackra/ui/native";
import { View } from "react-native";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { RECORD_PAGER_DEMO_KEYS } from "#src/demos/free/record-pager/record-pager-demo-keys.constant";

/** The demo's keys. */
const K = RECORD_PAGER_DEMO_KEYS.demo_free.record_pager.view;

/** The orders the list shows, in its order; names are sample data. */
const ORDERS = [
  { id: "ORD-1041", customer: "Lina Haddad" },
  { id: "ORD-1042", customer: "Omar Farouk" },
  { id: "ORD-1043", customer: "Sara Ahmed" },
  { id: "ORD-1044", customer: "Yusuf Kaya" },
  { id: "ORD-1045", customer: "Maya Chen" },
];

/** The ids in the order the list shows them. */
const IDS = ORDERS.map((order) => order.id);

/** RecordPager: step through the orders from the record's header. */
export default function ViewExample() {
  const t = useCatalogueText(MESSAGES.en);
  usePublishListOrder("demo-native-orders", IDS);
  const [id, setId] = useState("ORD-1043");
  const order = ORDERS.find((one) => one.id === id);
  return (
    <View className="flex-row items-center gap-3">
      <View className="flex-1">
        <Text>{order?.customer}</Text>
        <Text type="small" tone="muted">
          {t(K.order, { id })}
        </Text>
      </View>
      <RecordPager list="demo-native-orders" recordId={id} onMove={setId} />
    </View>
  );
}
