/**
 * Stackra file contract:
 * Purpose: `NativeAnswerNoSource`, the phone's `answer.no_source`: the marker that a line cites no source.
 * Boundary: a document block; `NoSourceMarker` has no native part yet, so it is a muted line with the `ui::no_source_marker.*` words the web part shows, its description as the accessible hint.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Text } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { NATIVE_PART_KEYS } from "#core/constants/native-part-keys.constant";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** N: the no-source words of `@stackra/ui`. */
const N = NATIVE_PART_KEYS.ui.no_source_marker;

/** The no-source marker, on a phone. */
export function NativeAnswerNoSource(_props: AnswerBlockProps<"answer.no_source">): ReactElement {
  const t = useNativeBlocksText();
  return (
    <Text type="small" tone="muted" accessibilityHint={t(N.description)}>
      {t(N.label)}
    </Text>
  );
}
