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
import { QuestionnaireCard } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { askQuestionOf } from "#core/functions/ask-question-of.function";
import { useAskReply } from "#react/hooks/use-ask-reply";
import type { AssistantAskProps } from "#native/assistant-ask/assistant-ask.props";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** A question back to the person, on a phone. */
export function AssistantAsk({ ask, onReply }: AssistantAskProps): ReactElement {
  const t = useNativeBlocksText();
  const { sent, submit } = useAskReply(ask, onReply);
  return (
    <QuestionnaireCard
      title={t(K.decision_ask)}
      questions={[askQuestionOf(ask, t)]}
      isSubmitting={sent}
      onSubmit={submit}
    />
  );
}
