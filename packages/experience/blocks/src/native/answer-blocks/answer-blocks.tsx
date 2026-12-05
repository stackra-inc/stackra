/**
 * Stackra file contract:
 * Purpose: `AnswerBlocks` (native), one answer's `data-blocks` part drawn on a phone through the native
 *          `DocumentRenderer`, with the catalogue's native components.
 * Boundary: a catalogue it does not know (anything but `1.0`), or a block that throws while drawing, shows the
 *           "couldn't be shown" line instead, never a blank or a crash (ADR 0538, amendment of 2026-12-05). The
 *           server has already checked the document (`validateDocument`, kind `answer`) and resolved its values; no
 *           code travels (ADR 0110). The error boundary is the web one: a plain React class with no DOM.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 3); STA-3327.
 */
import { DocumentRenderer } from "@stackra/experience/native";
import { Stack, Text } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { registerAnswerBlocks } from "#native/answer-blocks/register-answer-blocks.function";
import type { AnswerBlocksProps } from "#native/answer-blocks/answer-blocks.props";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";
import { AnswerBoundary } from "#react/answer-blocks/answer-boundary";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** An answer's blocks, on a phone. */
export function AnswerBlocks({ part }: AnswerBlocksProps): ReactElement {
  const t = useNativeBlocksText();
  registerAnswerBlocks();
  const notShown = (
    <Text type="small" tone="danger" accessibilityRole="alert">
      {t(K.part_not_shown)}
    </Text>
  );
  return (
    <Stack testID="answer-blocks" gap="md">
      {part.catalogue === "1.0" ? (
        <AnswerBoundary fallback={notShown}>
          <DocumentRenderer document={part.blocks} />
        </AnswerBoundary>
      ) : (
        notShown
      )}
    </Stack>
  );
}
