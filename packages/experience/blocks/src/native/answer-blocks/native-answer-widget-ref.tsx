/**
 * Stackra file contract:
 * Purpose: `NativeAnswerWidgetRef`, the phone's `answer.widget_ref`: a button that opens a dashboard widget with the answer's filters.
 * Boundary: a document block; without the host's `openWidget` it draws nothing.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import type { Json } from "@stackra/contracts";
import { Button } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A link to a dashboard widget, on a phone. */
export function NativeAnswerWidgetRef({
  widgetKey,
  filters,
}: AnswerBlockProps<"answer.widget_ref">): ReactElement | null {
  const t = useNativeBlocksText();
  const { openWidget } = useContext(AssistantHostContext);
  if (openWidget === undefined) return null;
  return (
    <Button
      size="sm"
      variant="secondary"
      onPress={() => openWidget(widgetKey, filters as Readonly<Record<string, Json>> | undefined)}
    >
      {t(K.open_widget)}
    </Button>
  );
}
