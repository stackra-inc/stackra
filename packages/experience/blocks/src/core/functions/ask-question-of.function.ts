/**
 * Stackra file contract:
 * Purpose: `askQuestionOf(ask, t)` and its partner `askReplyOf`, the bridge between a question the assistant asks back
 *          (a `data-ask` part) and `QuestionnaireCard`: the one question with its kind, options and whether it may be
 *          left empty.
 * Boundary: pure; the web and native `AssistantAsk` both call it. A yes or no ask offers the catalogue's Yes and No.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 18: the reply to an ask).
 */
import { AskMode } from "@stackra/ai/contracts";
import type { AskPart } from "@stackra/ai/contracts";

import { ASK_ANSWER_ID } from "#core/constants/ask-answer-id.constant";
import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { BlocksText } from "#core/types/blocks-text.type";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/**
 * The questionnaire question for an ask.
 *
 * @param ask - the checked `data-ask` part.
 * @param t - the package's translator, for Yes and No.
 * @returns the question as `QuestionnaireCard` takes it.
 * @example
 * askQuestionOf({ askId: "a1", question: "Ship today?", mode: "yes_no" }, t).options; // Yes, No
 */
export function askQuestionOf(
  ask: AskPart,
  t: BlocksText,
): {
  readonly id: string;
  readonly title: string;
  readonly kind: "single" | "multiple" | "text";
  readonly options?: readonly { readonly value: string; readonly label: string }[];
  readonly isRequired: boolean;
} {
  const kind =
    ask.mode === AskMode.Multiple ? "multiple" : ask.mode === AskMode.Text ? "text" : "single";
  const options =
    ask.mode === AskMode.YesNo
      ? [
          { value: "yes", label: t(K.yes) },
          { value: "no", label: t(K.no) },
        ]
      : (ask.options ?? []);
  return {
    id: ASK_ANSWER_ID,
    title: ask.question,
    kind,
    ...(kind === "text" ? {} : { options }),
    isRequired: ask.skippable !== true,
  };
}
