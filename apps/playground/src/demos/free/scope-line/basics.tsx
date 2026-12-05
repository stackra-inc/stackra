/**
 * Stackra file contract:
 * Purpose: the "basics" demo of the web ScopeLine: what an answer about late orders checked, left out and changed.
 * Boundary: a demo with no props: @stackra/ui only, every word from the catalogue. The same file is the preview and
 *           the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0060 (light, dark, RTL);
 *          ADR 0538 (decision 44).
 */
import { ScopeLine, useCatalogueText } from "@stackra/ui/react";

import { MESSAGES } from "#src/constants/messages.constant";
import { SCOPE_LINE_KEYS } from "#src/demos/free/scope-line/scope-line-keys.constant";

/** The demo's keys. */
const K = SCOPE_LINE_KEYS.scope_line.basics;

/** Scope line: what an answer about late orders checked, left out and changed. */
export default function Basics() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <ScopeLine
      checked={[t(K.orders), t(K.shipments)]}
      notChecked={[t(K.returns)]}
      changed={[t(K.order)]}
    />
  );
}
