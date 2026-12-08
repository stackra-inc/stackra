/**
 * Stackra file contract:
 * Purpose: the "import" demo of the web SuccessState: a contact import that finished with nothing failed, so the step
 *          closes itself after its countdown unless the person keeps it open.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           "Closing" here swaps the step for a line and a button that shows it again.
 * Runtime: browser
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import { Button, SuccessState, Text, useCatalogueText } from "@stackra/ui/react";
import { useState } from "react";
import { MESSAGES } from "#src/constants/messages.constant";
import { SUCCESS_STATE_KEYS } from "#src/demos/free/success-state/success-state-keys.constant";

/** The demo's keys. */
const K = SUCCESS_STATE_KEYS.success_state.import;

/** SuccessState: an import with nothing failed closes itself. */
export default function Import() {
  const t = useCatalogueText(MESSAGES.en);
  const [isClosed, setClosed] = useState(false);
  if (isClosed)
    return (
      <div className="grid justify-items-start gap-2">
        <Text>{t(K.closed)}</Text>
        <Button variant="secondary" onPress={() => setClosed(false)}>
          {t(K.again)}
        </Button>
      </div>
    );
  return (
    <SuccessState
      title={t(K.title)}
      counts={{ created: 12, updated: 3, skipped: 1 }}
      next={t(K.next)}
      links={[{ label: t(K.link), href: "#new-contacts" }]}
      onFinish={() => setClosed(true)}
    />
  );
}
