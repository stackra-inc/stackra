/**
 * Stackra file contract:
 * Purpose: the "arabic" demo of the web RecordPager: in Arabic the place reads from the right and the chevrons keep
 *          their meaning.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import { RecordPager, useCatalogueText, usePublishListOrder } from "@stackra/ui/react";
import { useState } from "react";
import { MESSAGES } from "#src/constants/messages.constant";
import { RECORD_PAGER_KEYS } from "#src/demos/free/record-pager/record-pager-keys.constant";

/** The demo's keys. */
const K = RECORD_PAGER_KEYS.record_pager.arabic;

/** Seven requests in the order the list shows them; sample ids. */
const IDS = ["r-1", "r-2", "r-3", "r-4", "r-5", "r-6", "r-7"];

/** RecordPager: in Arabic the place reads from the right. */
export default function Arabic() {
  const t = useCatalogueText(MESSAGES.en);
  usePublishListOrder("demo-requests", IDS);
  const [id, setId] = useState("r-5");
  return (
    <div
      dir="rtl"
      lang="ar"
      className="flex items-center gap-3 rounded-[var(--radius)] border border-separator px-4 py-3"
    >
      <span className="min-w-0 flex-1 font-medium">{t(K.title, { id })}</span>
      <RecordPager list="demo-requests" recordId={id} onMove={setId} />
    </div>
  );
}
