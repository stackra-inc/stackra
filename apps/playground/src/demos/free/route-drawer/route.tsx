/**
 * Stackra file contract:
 * Purpose: the "route" demo of the drawers addressed by the URL: a link opens a three-step `RouteDrawer` whose step is
 *          kept in the page address (`?step=2`, written with replace), so a reload lands on the same step and Back
 *          closes the drawer. The address is shown under the link.
 * Boundary: a demo with no props. The playground's router owns the page, so the search parameter `invoice` stands in
 *           for the drawer's route; in an app the drawer is the element of a child route (`invoices/:id`). The adapter
 *           over React Router is `useRouterDrawerUrl` beside this file.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0317 (decision 2); STA-3051
 *          (a link opens the drawer at its step, Back closes it).
 */
import {
  DrawerUrlProvider,
  Link,
  ResourceDrawer,
  RouteDrawer,
  Text,
  useCatalogueText,
  useDrawerLayer,
  useDrawerStep,
} from "@stackra/ui/react";
import { useLocation } from "react-router";

import { MESSAGES } from "#src/constants/messages.constant";
import { ROUTE_DRAWER_KEYS } from "#src/demos/free/route-drawer/route-drawer-keys.constant";
import { useRouterDrawerUrl } from "#src/demos/free/route-drawer/use-router-drawer-url";

/** The demo's keys. */
const K = ROUTE_DRAWER_KEYS.route_drawer;

/** What each step asks for. */
const STEPS = [K.step_details, K.step_lines, K.step_review] as const;

/** The invoice's three steps; the step is in the address. */
function InvoiceSteps() {
  const t = useCatalogueText(MESSAGES.en);
  const layer = useDrawerLayer();
  const [step, goTo] = useDrawerStep(STEPS.length);
  const isLast = step === STEPS.length - 1;
  return (
    <ResourceDrawer
      title={t(K.invoice_title)}
      subtitle={t(K.step_label, { step: step + 1, total: STEPS.length })}
      toolbar={
        <Text type="small" tone="muted">
          {t(K.steps)}
        </Text>
      }
      onBack={step > 0 ? () => goTo(step - 1) : undefined}
      primary={{
        label: t(isLast ? K.finish : K.next),
        onPress: () => (isLast ? layer.forceClose() : goTo(step + 1)),
      }}
    >
      <Text>{t(STEPS[step] ?? K.step_details)}</Text>
    </ResourceDrawer>
  );
}

/** The Route drawer demo: route. */
export default function Route() {
  const t = useCatalogueText(MESSAGES.en);
  const url = useRouterDrawerUrl();
  const { pathname, search } = useLocation();
  // The address keeps its other values (the page's scheme and language), which a bare `?invoice=` would drop.
  const opened = new URLSearchParams(search);
  opened.set("invoice", "INV-1042");
  return (
    <DrawerUrlProvider url={url}>
      <div className="grid gap-2">
        <Link href={`${pathname}?${opened.toString()}`}>{t(K.open_invoice)}</Link>
        <Text type="small" tone="muted">
          {t(K.route_hint)}
        </Text>
        <Text type="small" tone="muted" data-testid="route-drawer-address">
          <bdi>{t(K.address_now, { address: `${pathname}${search}` })}</bdi>
        </Text>
      </div>
      {url.get("invoice") === null ? null : (
        <RouteDrawer
          kind="playground-invoice-steps"
          width="standard"
          isForm
          onClose={() => url.replace({ invoice: null, step: null, layer: null })}
        >
          <InvoiceSteps />
        </RouteDrawer>
      )}
    </DrawerUrlProvider>
  );
}
