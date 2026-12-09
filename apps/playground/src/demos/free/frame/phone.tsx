/**
 * Stackra file contract:
 * Purpose: the "phone" demo of the web Frame: a customer's subscription screen on an iPhone, 288 px wide by default,
 *          with its status bar, Dynamic Island and home indicator. The screen's parts are the frame's direct children,
 *          so the frame keeps each one whole: the invoices that do not fit are left out, never cut in half, and the
 *          last one fades into the bottom safe area.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           Invoice numbers are data, never translated.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-2041.
 */
import { Button, Chip, Frame, Heading, Text, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { FRAME_KEYS } from "#src/demos/free/frame/frame-keys.constant";

/** The demo's keys. */
const K = FRAME_KEYS.frame;

/** More invoices than the screen holds, newest first (numbers are data, never translated). */
const INVOICES = [
  { number: "INV-1047", isPaid: false },
  { number: "INV-1046", isPaid: true },
  { number: "INV-1045", isPaid: true },
  { number: "INV-1044", isPaid: true },
  { number: "INV-1043", isPaid: true },
  { number: "INV-1042", isPaid: true },
  { number: "INV-1041", isPaid: true },
] as const;

/** Frame: a phone around a mobile screen. */
export default function Phone() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <Frame variant="phone">
      <div className="grid gap-1 px-5 pt-2 pb-4">
        <Text type="small" tone="muted">
          {t(K.subscription)}
        </Text>
        <div className="flex items-center justify-between gap-2">
          <Heading level={3}>{t(K.plan)}</Heading>
          <Chip size="sm" variant="soft" tone="success">
            {t(K.active)}
          </Chip>
        </div>
        <Text tone="muted">{t(K.renews)}</Text>
      </div>
      <div className="px-5 pb-5">
        <Button variant="secondary" isFullWidth>
          {t(K.manage)}
        </Button>
      </div>
      <Text type="small" tone="muted" className="px-5 pb-2">
        {t(K.invoices)}
      </Text>
      {INVOICES.map((invoice) => (
        <div
          key={invoice.number}
          className="flex items-center gap-3 border-t border-separator px-5 py-3"
        >
          <Text elementType="span" dir="ltr" className="font-mono">
            {invoice.number}
          </Text>
          <Text elementType="span" tone="muted" className="flex-1" isTruncated>
            {t(K.growth)}
          </Text>
          <Chip size="sm" variant="soft" tone={invoice.isPaid ? "success" : "warning"}>
            {t(invoice.isPaid ? K.paid : K.due)}
          </Chip>
        </div>
      ))}
    </Frame>
  );
}
