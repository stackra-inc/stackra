/**
 * Stackra file contract:
 * Purpose: `NativeAnswerProperties`, the phone's `answer.properties`: label and value pairs.
 * Boundary: a document block; values are resolved on the server, an unresolved ref shows as a dash.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { PropertyList } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";

/** Label and value pairs, on a phone. */
export function NativeAnswerProperties({
  items,
}: AnswerBlockProps<"answer.properties">): ReactElement {
  return (
    <PropertyList
      items={items.map((item, index) => ({
        id: String(index),
        label: item.label,
        value: refText(item.value),
      }))}
    />
  );
}
