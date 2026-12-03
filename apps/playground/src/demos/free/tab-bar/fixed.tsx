/**
 * Stackra file contract:
 * Purpose: the "fixed" demo of the web Tab bar: the bar pinned to the bottom of the screen at phone width, floating
 *          20 px above the edge; from the `md` breakpoint up it is hidden, where the Sidebar takes over.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           Nothing wraps it in a `transform`, `filter` or `contain`, which would make `fixed` relative to the wrapper
 *           and not to the viewport. A fixed bar is followed by a hidden block of its own height.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-1371 (wave A, owner request 2026-10-29); STA-3125.
 */
import { TabBar, useCatalogueText } from "@stackra/ui/react";
import { Icons } from "#src/constants/icons.constant";
import { MESSAGES } from "#src/constants/messages.constant";
import { TAB_BAR_KEYS } from "#src/demos/free/tab-bar/tab-bar-keys.constant";

/** The demo's keys. */
const K = TAB_BAR_KEYS.tab_bar.fixed;

/** Tab bar: pinned to the bottom of the screen at phone width, floating above the edge. */
export default function Fixed() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <TabBar
      position="fixed"
      label={t(K.label)}
      items={[
        { id: "home", label: t(K.home), icon: Icons.House, href: "#home", isCurrent: true },
        { id: "orders", label: t(K.orders), icon: Icons.ShoppingBag, href: "#orders", badge: 3 },
        { id: "alerts", label: t(K.alerts), icon: Icons.Bell, href: "#alerts" },
      ]}
    />
  );
}
