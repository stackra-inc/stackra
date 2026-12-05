/**
 * Stackra file contract:
 * Purpose: `NativeAnswerTimeline`, the phone's `answer.timeline`: dated events in order, each with its detail.
 * Boundary: a document block on the native `Timeline`.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Text, Timeline } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A timeline of events, on a phone. */
export function NativeAnswerTimeline({ items }: AnswerBlockProps<"answer.timeline">): ReactElement {
  const t = useNativeBlocksText();
  return (
    <Timeline
      label={t(K.timeline)}
      variant="compact"
      items={items.map((item, index) => ({
        id: String(index),
        title: <Text type="small">{item.title}</Text>,
        at: refText(item.at),
        ...(item.detail === undefined ? {} : { body: <Text type="small">{item.detail}</Text> }),
      }))}
    />
  );
}
