/**
 * Stackra file contract:
 * Purpose: `NativeAnswerAlert`, the phone's `answer.alert`: a notice with a tone, a title and an optional body.
 * Boundary: a document block on the native `Alert`; `info` draws in the accent tone.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Alert } from "@stackra/ui/native";
import type { ReactElement } from "react";

import type { AnswerBlockProps } from "#core/types/answer-block-props.type";

/** The alert tone for each answer tone. */
const TONE = Object.freeze({
  info: "accent",
  success: "success",
  warning: "warning",
  danger: "danger",
} as const);

/** A notice, on a phone. */
export function NativeAnswerAlert({
  tone,
  title,
  body,
}: AnswerBlockProps<"answer.alert">): ReactElement {
  return (
    <Alert tone={TONE[tone]} title={title} {...(body === undefined ? {} : { description: body })} />
  );
}
