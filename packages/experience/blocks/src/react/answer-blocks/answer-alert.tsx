/**
 * Stackra file contract:
 * Purpose: `AnswerAlert`, the web renderer of `answer.alert`: `@stackra/ui`'s `Alert` in the block's tone with its
 *          title and body.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Alert } from "@stackra/ui/react";
import type { ReactElement } from "react";

import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";

/** The theme tone of each alert tone. */
const TONE = Object.freeze({
  info: "accent",
  success: "success",
  warning: "warning",
  danger: "danger",
} as const);

/** A notice inside an answer. */
export function AnswerAlert({ tone, title, body }: AnswerBlockProps<"answer.alert">): ReactElement {
  return (
    <div data-slot="answer-alert" data-tone={tone}>
      <Alert
        tone={TONE[tone]}
        title={<span dir="auto">{title}</span>}
        {...(body === undefined ? {} : { description: <span dir="auto">{body}</span> })}
      />
    </div>
  );
}
