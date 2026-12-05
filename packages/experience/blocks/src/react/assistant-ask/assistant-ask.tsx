/**
 * Stackra file contract:
 * Purpose: `AssistantAsk`, a question the assistant asks back (`data-ask`), drawn as `@stackra/ui`'s
 *          `QuestionnaireCard` titled "Answer this question" with the one question: one choice, several, yes or no, or
 *          free text; a skippable question can be sent empty, which replies with a skip.
 * Boundary: presentation; it sends nothing itself: `onReply` gets an `AskReply` with exactly one of values, text or
 *           skip (ADR 0538 decision 18), and the card stays sent once answered. The question keeps its own direction.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 10, 11 and 18).
 */
import { AskMode } from "@stackra/ai/contracts";
import type { AskReply } from "@stackra/ai/contracts";
import { QuestionnaireCard } from "@stackra/ui/react";
import { useState, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AssistantAskProps } from "#react/assistant-ask/assistant-ask.props";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The id the one question's answer is reported under. */
const ANSWER = "answer";

/** A question back to the person. */
export function AssistantAsk({ ask, onReply }: AssistantAskProps): ReactElement {
  const t = useBlocksText();
  const [sent, setSent] = useState(false);
  const options =
    ask.mode === AskMode.YesNo
      ? [
          { value: "yes", label: t(K.yes) },
          { value: "no", label: t(K.no) },
        ]
      : (ask.options ?? []);
  const kind =
    ask.mode === AskMode.Multiple ? "multiple" : ask.mode === AskMode.Text ? "text" : "single";
  return (
    <div data-slot="assistant-ask" data-mode={ask.mode} data-sent={sent ? "" : undefined}>
      <QuestionnaireCard
        title={t(K.decision_ask)}
        questions={[
          {
            id: ANSWER,
            title: ask.question,
            kind,
            ...(kind === "text" ? {} : { options }),
            isRequired: ask.skippable !== true,
          },
        ]}
        isSubmitting={sent}
        onSubmit={(answers) => {
          const value = answers[ANSWER];
          const values =
            value === undefined ? [] : typeof value === "string" ? [value] : [...value];
          const filled = values.filter((entry) => entry.trim() !== "");
          let reply: AskReply;
          if (filled.length === 0) reply = { askId: ask.askId, skip: true };
          else if (kind === "text") reply = { askId: ask.askId, text: filled.join("\n") };
          else reply = { askId: ask.askId, values: filled };
          if (onReply(reply)) setSent(true);
        }}
      />
    </div>
  );
}
