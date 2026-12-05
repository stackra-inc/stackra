/**
 * Stackra file contract:
 * Purpose: `NativeAnswerGuide`, the phone's `answer.guide`: a guide's title and steps, and Start when the host can start guides.
 * Boundary: a document block; Start hands the anchor to the host's `startGuide`.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Button, Stack, Text } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A guide to start, on a phone. */
export function NativeAnswerGuide({
  anchor,
  title,
  steps,
}: AnswerBlockProps<"answer.guide">): ReactElement {
  const t = useNativeBlocksText();
  const { startGuide } = useContext(AssistantHostContext);
  return (
    <Stack testID="answer-guide" accessibilityLabel={title} gap="xs">
      <Text type="small" accessibilityRole="header">
        {title}
      </Text>
      {(steps ?? []).map((step, index) => (
        <Text key={step} type="small">{`${index + 1}. ${step}`}</Text>
      ))}
      {startGuide === undefined ? null : (
        <Button size="sm" variant="secondary" onPress={() => startGuide(anchor)}>
          {t(K.guide_start)}
        </Button>
      )}
    </Stack>
  );
}
