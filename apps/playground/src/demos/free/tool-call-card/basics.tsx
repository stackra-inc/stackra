/**
 * Stackra file contract:
 * Purpose: the "basics" demo of the web ToolCallCard: a finished search with its input and result open, and a refund that failed with its reason.
 * Boundary: a demo with no props: @stackra/ui only, every word from the catalogue. The same file is the preview and
 *           the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0538 (decision 44).
 */
import { ToolCallCard, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { TOOL_CALL_CARD_KEYS } from "#src/demos/free/tool-call-card/tool-call-card-keys.constant";

/** The demo's keys. */
const K = TOOL_CALL_CARD_KEYS.tool_call_card.basics;

/** Tool call card: a finished search with its input and result open, and a refund that failed with its reason. */
export default function Basics() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div className="grid w-full max-w-md gap-3">
      <ToolCallCard
        title={t(K.search)}
        status="done"
        fields={[{ label: t(K.status), value: t(K.late) }]}
        output={t(K.found)}
        defaultExpanded
      />
      <ToolCallCard title={t(K.refund)} status="failed" error={t(K.declined)} />
    </div>
  );
}
