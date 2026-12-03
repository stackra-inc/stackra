/**
 * Stackra file contract:
 * Purpose: the "three" demo of the web Tab bar: three places, so the floating pill hugs its tabs instead of spanning
 *          the row.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-1371 (wave A, owner request 2026-10-29); STA-3125.
 */
import { TabBar, useCatalogueText } from "@stackra/ui/react";
import { Icons } from "#src/constants/icons.constant";
import { MESSAGES } from "#src/constants/messages.constant";
import { TAB_BAR_KEYS } from "#src/demos/free/tab-bar/tab-bar-keys.constant";

/** The demo's keys. */
const K = TAB_BAR_KEYS.tab_bar.three;

/** Tab bar: three places, so the floating pill hugs its tabs instead of spanning the row. */
export default function Three() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <TabBar
      position="static"
      label={t(K.label)}
      items={[
        { id: "home", label: t(K.home), icon: Icons.House, href: "#home", isCurrent: true },
        { id: "orders", label: t(K.orders), icon: Icons.ShoppingBag, href: "#orders", badge: 3 },
        { id: "alerts", label: t(K.alerts), icon: Icons.Bell, href: "#alerts" },
      ]}
    />
  );
}
