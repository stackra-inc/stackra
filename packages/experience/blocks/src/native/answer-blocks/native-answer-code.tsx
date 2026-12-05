/**
 * Stackra file contract:
 * Purpose: `NativeAnswerCode`, the phone's `answer.code`: a code sample with its language and Copy.
 * Boundary: a document block on the native `CodeBlock`; code always reads left to right.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { CodeBlock } from "@stackra/ui/native";
import type { ReactElement } from "react";

import type { AnswerBlockProps } from "#core/types/answer-block-props.type";

/** A code sample, on a phone. */
export function NativeAnswerCode({
  language,
  code,
}: AnswerBlockProps<"answer.code">): ReactElement {
  return <CodeBlock code={code} language={language} isCopyable />;
}
