/**
 * Stackra file contract:
 * Purpose: `NativeAnswerActions`, the phone's `answer.actions`: the buttons the answer offers (open a record, open a path or link, run a page action, ask a follow-up).
 * Boundary: a document block; `actionPressOf`, shared with the web, decides what may draw: an app path or an `https:` URL on `allowedOrigins`, a record handle, a page action the page offers now. An external link names its destination beside the label.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Button, Cluster } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { actionPressOf } from "#core/functions/action-press-of.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** The answer's buttons, on a phone. */
export function NativeAnswerActions({ items }: AnswerBlockProps<"answer.actions">): ReactElement {
  const t = useNativeBlocksText();
  const host = useContext(AssistantHostContext);
  return (
    <Cluster testID="answer-actions" gap="sm">
      {items.map((item) => {
        const action = actionPressOf(item, host);
        if (action === undefined) return null;
        // the destination is part of the button's words, so a label cannot hide where it leads
        const words =
          action.external === undefined
            ? item.label
            : `${item.label} · ${t(K.opens, { host: action.external })}`;
        return (
          <Button
            key={`${item.action}:${item.target}`}
            size="sm"
            variant="secondary"
            onPress={action.press}
          >
            {words}
          </Button>
        );
      })}
    </Cluster>
  );
}
