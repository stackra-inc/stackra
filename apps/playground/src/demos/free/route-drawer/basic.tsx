/**
 * Stackra file contract:
 * Purpose: the "basic" demo of the drawers addressed by the URL: an `OverlayDrawer` at the standard width holding a
 *          `ResourceDrawer` (title, subtitle, a chip, Close, a scrolling body and a footer with Cancel and one primary
 *          action, which ⌘↵ also presses). Drag or arrow-key its inner edge: it snaps to 400, 640 or 960 px and the
 *          width is remembered for its kind; the width menu in the head sets it too.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          STA-3051.
 */
import {
  Button,
  Chip,
  OverlayDrawer,
  ResourceDrawer,
  TextField,
  useCatalogueText,
} from "@stackra/ui/react";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { ROUTE_DRAWER_KEYS } from "#src/demos/free/route-drawer/route-drawer-keys.constant";

/** The demo's keys. */
const K = ROUTE_DRAWER_KEYS.route_drawer;

/** The Route drawer demo: basic. */
export default function Basic() {
  const t = useCatalogueText(MESSAGES.en);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onPress={() => setIsOpen(true)}>
        {t(K.open_invoice)}
      </Button>
      <OverlayDrawer
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        width="standard"
        kind="playground-invoice"
      >
        <ResourceDrawer
          title={t(K.invoice_title)}
          subtitle={t(K.invoice_subtitle)}
          chips={
            <Chip size="sm" variant="soft">
              {t(K.status_draft)}
            </Chip>
          }
          primary={{ label: t(K.save), onPress: () => setIsOpen(false) }}
        >
          <div className="grid gap-4">
            <TextField label={t(K.customer_label)} defaultValue={t(K.customer_name)} />
            <TextField label={t(K.amount_label)} defaultValue={t(K.amount)} />
          </div>
        </ResourceDrawer>
      </OverlayDrawer>
    </>
  );
}
