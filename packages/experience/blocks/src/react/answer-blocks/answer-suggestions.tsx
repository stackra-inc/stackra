/**
 * Stackra file contract:
 * Purpose: `AnswerSuggestions`, the web renderer of `answer.suggestions`: up to four follow-up questions as
 *          `@stackra/ui`'s `PromptSuggestions`, each sent as the person's next message.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). With no `prompt` verb (an answer drawn outside the widget) it draws no control.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { PromptSuggestions } from "@stackra/ui/react";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** The follow-up questions an answer suggests. */
export function AnswerSuggestions({
  items,
}: AnswerBlockProps<"answer.suggestions">): ReactElement | null {
  const t = useBlocksText();
  const { prompt } = useContext(AssistantHostContext);
  // No way to send a follow-up (a standalone answer outside the widget): no control, as for every missing verb.
  if (prompt === undefined) return null;
  return (
    <div data-slot="answer-suggestions">
      <PromptSuggestions
        label={t(K.follow_ups)}
        suggestions={items.map((item, index) => ({
          id: String(index),
          title: item.label,
          prompt: item.prompt,
        }))}
        onSelect={(suggestion) => prompt(suggestion.prompt ?? suggestion.title)}
      />
    </div>
  );
}
