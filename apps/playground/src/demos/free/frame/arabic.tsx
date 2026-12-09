/**
 * Stackra file contract:
 * Purpose: the "arabic" demo of the web Frame: a window and a phone in a right-to-left page. The window's dots move to
 *          the right and its address keeps its own order; the phone's time moves to the right and its signal, wi-fi
 *          and battery to the left, never flipped.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           The address and invoice numbers are data, never translated.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-2041.
 */
import { Chip, Frame, Heading, Text, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { FRAME_KEYS } from "#src/demos/free/frame/frame-keys.constant";

/** The demo's keys. */
const K = FRAME_KEYS.frame.arabic;

/** The invoice's number (data, never translated). */
const INVOICE = "INV-1047";

/** Frame: a window and a phone, mirrored in Arabic. */
export default function Arabic() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div dir="rtl" lang="ar" className="flex w-full flex-wrap items-start justify-center gap-6">
      <Frame title="console.example.com/billing/invoices" className="w-full max-w-sm">
        <div className="grid gap-2 p-4">
          <Text className="font-semibold">{t(K.invoices)}</Text>
          <div className="flex items-center gap-3">
            <Text elementType="span" dir="ltr" className="font-mono">
              {INVOICE}
            </Text>
            <Text elementType="span" tone="muted" className="flex-1" isTruncated>
              {t(K.growth)}
            </Text>
            <Chip size="sm" variant="soft" tone="warning">
              {t(K.due)}
            </Chip>
          </div>
        </div>
      </Frame>
      <Frame variant="phone" className="w-56">
        <div className="grid gap-1 px-5 pt-2">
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
      </Frame>
    </div>
  );
}
