/**
 * Stackra file contract:
 * Purpose: the "failures" demo of the web SuccessState: an import where two rows failed; the failures stay on screen
 *          with their reasons and the step never closes itself.
 * Boundary: a demo with no props, @stackra/ui only; the same file is the preview and the code shown.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import { Button, SuccessState, useCatalogueText } from "@stackra/ui/react";
import { MESSAGES } from "#src/constants/messages.constant";
import { SUCCESS_STATE_KEYS } from "#src/demos/free/success-state/success-state-keys.constant";

/** The demo's keys. */
const K = SUCCESS_STATE_KEYS.success_state.failures;

/** SuccessState: some rows failed, so the step stays open with the reasons. */
export default function Failures() {
  const t = useCatalogueText(MESSAGES.en);
  return (
    <SuccessState
      title={t(K.title)}
      counts={{ created: 10, failed: 2 }}
      failures={[
        { id: "row-4", label: t(K.row, { row: 4 }), reason: t(K.reason_email) },
        { id: "row-9", label: t(K.row, { row: 9 }), reason: t(K.reason_phone) },
      ]}
      next={t(K.next)}
      onFinish={() => undefined}
    >
      <div>
        <Button variant="secondary">{t(K.retry)}</Button>
      </div>
    </SuccessState>
  );
}
