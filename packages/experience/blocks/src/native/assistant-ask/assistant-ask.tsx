/**
 * Stackra file contract:
 * Purpose: `AssistantAsk` (native), a question the assistant asks back, on a phone: one question in a
 *          `QuestionnaireCard` (yes or no, one choice, several, or free text), sent as the `reply` message.
 * Boundary: the question and the reply come from `askQuestionOf` and `askReplyOf`, shared with the web; blanks become
 *           a skip. Once sent the card waits; a refusal naming this ask that frees a press (write failed, rate limited,
 *           busy) lets the person send again.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 11 and 18, amendment of 2026-12-05); STA-3327.
 */
import { AssistantContext } from "@stackra/ai/hooks";
import { QuestionnaireCard } from "@stackra/ui/native";
import { useContext, useEffect, useState, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { PRESS_RELEASES } from "#core/constants/press-releases.constant";
import { askQuestionOf } from "#core/functions/ask-question-of.function";
import { askReplyOf } from "#core/functions/ask-reply-of.function";
import type { AssistantAskProps } from "#native/assistant-ask/assistant-ask.props";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** A question back to the person, on a phone. */
export function AssistantAsk({ ask, onReply }: AssistantAskProps): ReactElement {
  const t = useNativeBlocksText();
  const [sent, setSent] = useState(false);
  const client = useContext(AssistantContext)?.client;
  useEffect(
    () =>
      client?.onRefusal((code, ref) => {
        if (ref === ask.askId && PRESS_RELEASES.has(code)) setSent(false);
      }),
    [client, ask.askId],
  );
  return (
    <QuestionnaireCard
      title={t(K.decision_ask)}
      questions={[askQuestionOf(ask, t)]}
      isSubmitting={sent}
      onSubmit={(answers) => {
        if (onReply(askReplyOf(ask, answers))) setSent(true);
      }}
    />
  );
}
