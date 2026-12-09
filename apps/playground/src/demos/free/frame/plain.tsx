/**
 * Stackra file contract:
 * Purpose: the "plain" demo of the web Frame: one figure in a plain frame, lying flat on the page with one fine edge
 *          and no shadow, as a feature card shows a widget.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           The amount is data, formatted for the reader's locale.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); ADR 0501 (the surface ladder); STA-2041.
 */
import { Frame, Heading, Text, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { FRAME_KEYS } from "#src/demos/free/frame/frame-keys.constant";

/** The demo's keys. */
const K = FRAME_KEYS.frame;

/** The month's revenue, in minor units (data, never a float). */
const REVENUE_CENTS = 4_820_000;

/** Frame: a plain border around a figure. */
export default function Plain() {
  const t = useCatalogueText(MESSAGES.en);
  const amount = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(REVENUE_CENTS / 100);
  return (
    <Frame variant="plain" className="w-full max-w-xs">
      <div className="grid gap-1 p-5">
        <Text type="small" tone="muted">
          {t(K.revenue)}
        </Text>
        <Heading level={3}>{amount}</Heading>
        <Text type="small" tone="muted">
          {t(K.revenue_change)}
        </Text>
      </div>
    </Frame>
  );
}
