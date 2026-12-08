/**
 * Stackra file contract:
 * Purpose: the "arabic" demo of the web SuccessState: in Arabic the icon, heading, counts and next step read from the
 *          right.
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown. No `onFinish`,
 *           so this step shows no countdown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import { SuccessState, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { SUCCESS_STATE_KEYS } from "#src/demos/free/success-state/success-state-keys.constant";

/** The demo's keys. */
const K = SUCCESS_STATE_KEYS.success_state.arabic;

/** SuccessState: in Arabic everything reads from the right. */
export default function Arabic() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <div dir="rtl" lang="ar">
      <SuccessState title={t(K.title)} counts={{ created: 8, updated: 2 }} next={t(K.next)} />
    </div>
  );
}
