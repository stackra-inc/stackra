/**
 * Stackra file contract:
 * Purpose: `AssistantStatus` (native), the assistant's one-line state on a phone: a refusal's reason, connecting,
 *          writing, waiting for decisions, offline, error or closed; nothing while idle.
 * Boundary: a block under `AssistantProvider`; the words come from `statusWordsOf`, shared with the web. The line is a
 *           polite live region (TalkBack); nothing is drawn while idle.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 13 and 15); STA-3327; WCAG 2.2 SC 4.1.3.
 */
import { useAssistant } from "@stackra/ai/hooks";
import { Text } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { statusWordsOf } from "#core/functions/status-words-of.function";
import { useNativeAssistantIdentity } from "#native/hooks/use-native-assistant-identity";

/** The assistant's state, in words, on a phone. */
export function AssistantStatus(): ReactElement | null {
  const { state, decisions, refusal } = useAssistant();
  const { name, t } = useNativeAssistantIdentity();
  const words = statusWordsOf(state, refusal, decisions.length, name, t);
  if (words === null) return null;
  return (
    <Text testID="assistant-status" type="small" tone="muted" accessibilityLiveRegion="polite">
      {words}
    </Text>
  );
}
