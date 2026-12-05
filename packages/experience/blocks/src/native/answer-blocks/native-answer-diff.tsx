/**
 * Stackra file contract:
 * Purpose: `NativeAnswerDiff`, the phone's `answer.diff`: each changed file as signed diff lines.
 * Boundary: a document block; the lines come from `unifiedDiff`, shared with the web.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { CodeBlock, Stack } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { unifiedDiff } from "#core/functions/unified-diff.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** Changed files, on a phone. */
export function NativeAnswerDiff({ files }: AnswerBlockProps<"answer.diff">): ReactElement {
  const t = useNativeBlocksText();
  return (
    <Stack testID="answer-diff" accessibilityLabel={t(K.changes)} gap="sm">
      {files.map((file) => (
        <CodeBlock
          key={file.path}
          title={file.path}
          code={unifiedDiff(file.before, file.after)}
          isDiff
        />
      ))}
    </Stack>
  );
}
