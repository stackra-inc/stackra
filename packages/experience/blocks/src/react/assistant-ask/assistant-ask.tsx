/**
 * Stackra file contract:
 * Purpose: `AssistantAsk`, a question the assistant asks back (`data-ask`), drawn as `@stackra/ui`'s
 *          `QuestionnaireCard` titled "Answer this question" with the one question: one choice, several, yes or no, or
 *          free text; a skippable question can be sent empty, which replies with a skip.
 * Boundary: presentation; it sends nothing itself: `onReply` gets an `AskReply` with exactly one of values, text or
 *           skip (ADR 0538 decision 18), and the card stays sent once answered, unless a `write_failed`, `rate_limited`
 *           or `busy` refusal names its ask id, which frees it to be sent again. The question keeps its own direction.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 10, 11 and 18).
 */
import { QuestionnaireCard } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { askQuestionOf } from "#core/functions/ask-question-of.function";
import { useAskReply } from "#react/hooks/use-ask-reply";
import type { AssistantAskProps } from "#react/assistant-ask/assistant-ask.props";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** A question back to the person. */
export function AssistantAsk({ ask, onReply }: AssistantAskProps): ReactElement {
  const t = useBlocksText();
  const { sent, submit } = useAskReply(ask, onReply);
  return (
    <div data-slot="assistant-ask" data-mode={ask.mode} data-sent={sent ? "" : undefined}>
      <QuestionnaireCard
        title={t(K.decision_ask)}
        questions={[askQuestionOf(ask, t)]}
        isSubmitting={sent}
        onSubmit={submit}
      />
    </div>
  );
}
