/**
 * Stackra file contract:
 * Purpose: the "import" demo of the native SuccessState: a contact import that finished with nothing failed, so the
 *          step closes itself after its countdown unless the person keeps it open or touches it.
 * Boundary: a demo with no props, @stackra/ui and local state only; the same file is the preview and the code shown.
 *           "Closing" here swaps the step for a line and a button that shows it again.
 * Runtime: react-native
 * Governing contract: showcase redesign spec (2026-10-27) section 4 (demo contract); ADR 0302 (decisions 3 and 5);
 *          ADR 0060 (light, dark, RTL); STA-3747.
 */
import { Button, SuccessState, Text, useCatalogueText } from "@stackra/ui/native";
import { View } from "react-native";
import { useState } from "react";

import { MESSAGES } from "#src/constants/messages.constant";
import { SUCCESS_STATE_DEMO_KEYS } from "#src/demos/free/success-state/success-state-demo-keys.constant";

/** The demo's keys. */
const K = SUCCESS_STATE_DEMO_KEYS.demo_free.success_state.import;

/** SuccessState: an import with nothing failed closes itself. */
export default function Import() {
  const t = useCatalogueText(MESSAGES.en);
  const [isClosed, setClosed] = useState(false);
  if (isClosed)
    return (
      <View className="items-start gap-2">
        <Text>{t(K.closed)}</Text>
        <Button variant="secondary" onPress={() => setClosed(false)}>
          {t(K.again)}
        </Button>
      </View>
    );
  return (
    <SuccessState
      title={t(K.title)}
      counts={{ created: 12, updated: 3, skipped: 1 }}
      next={t(K.next)}
      onFinish={() => setClosed(true)}
    />
  );
}
