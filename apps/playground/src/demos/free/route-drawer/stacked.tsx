/**
 * Stackra file contract:
 * Purpose: the "stacked" demo of the drawers addressed by the URL: an order drawer whose customer opens as a
 *          `StackedDrawer` over it, and whose billing address, the third layer, opens as a page. The layer under
 *          recedes and keeps its state; Escape, Back and ⌘[ close the top layer only.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           With a `DrawerUrlProvider` above, each open layer is also in the address (`?layer=customer.address`).
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0317 (2026-10-28 amendment,
 *          stacked overlays); STA-3051 (at most three layers, the third a page).
 */
import {
  Button,
  OverlayDrawer,
  ResourceDrawer,
  StackedDrawer,
  Text,
  useCatalogueText,
  useDrawerStack,
} from "@stackra/ui/react";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ROUTE_DRAWER_KEYS } from "#src/demos/free/route-drawer/route-drawer-keys.constant";

/** The demo's keys. */
const K = ROUTE_DRAWER_KEYS.route_drawer;

/** A button that opens the stacked layer `id` of the drawer it sits in. */
function OpenLayer({ id, label }: { readonly id: string; readonly label: string }) {
  const stack = useDrawerStack();
  return (
    <div>
      <Button variant="secondary" onPress={() => stack.open(id)}>
        {label}
      </Button>
    </div>
  );
}

/** The Route drawer demo: stacked. */
export default function Stacked() {
  const t = useCatalogueText(MESSAGES.en);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onPress={() => setIsOpen(true)}>
        {t(K.open_order)}
      </Button>
      <OverlayDrawer isOpen={isOpen} onOpenChange={setIsOpen} kind="playground-order">
        <ResourceDrawer title={t(K.order_title)} hideCancel>
          <div className="grid gap-3">
            <Text>{t(K.order_body)}</Text>
            <OpenLayer id="customer" label={t(K.open_customer)} />
          </div>
          <StackedDrawer id="customer" kind="playground-customer">
            <ResourceDrawer title={t(K.customer_name)} hideCancel>
              <div className="grid gap-3">
                <Text>{t(K.customer_body)}</Text>
                <OpenLayer id="address" label={t(K.open_address)} />
              </div>
              <StackedDrawer id="address">
                <ResourceDrawer title={t(K.address_title)} hideCancel>
                  <Text>{t(K.address_body)}</Text>
                </ResourceDrawer>
              </StackedDrawer>
            </ResourceDrawer>
          </StackedDrawer>
        </ResourceDrawer>
      </OverlayDrawer>
    </>
  );
}
