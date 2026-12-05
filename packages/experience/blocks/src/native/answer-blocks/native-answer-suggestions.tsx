/**
 * Stackra file contract:
 * Purpose: `NativeAnswerSuggestions`, the phone's `answer.suggestions`: follow-up questions that send as the person's next message.
 * Boundary: a document block; without a way to send (`prompt`, outside the widget) it draws nothing.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { PromptSuggestions } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** Follow-up questions, on a phone. */
export function NativeAnswerSuggestions({
  items,
}: AnswerBlockProps<"answer.suggestions">): ReactElement | null {
  const t = useNativeBlocksText();
  const { prompt } = useContext(AssistantHostContext);
  if (prompt === undefined) return null;
  return (
    <PromptSuggestions
      label={t(K.follow_ups)}
      suggestions={items.map((item, index) => ({
        id: String(index),
        title: item.label,
        prompt: item.prompt,
      }))}
      onSelect={(suggestion) => prompt(suggestion.prompt ?? suggestion.title)}
    />
  );
}
