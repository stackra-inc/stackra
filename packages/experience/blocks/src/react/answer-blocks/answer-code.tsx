/**
 * Stackra file contract:
 * Purpose: `AnswerCode`, the web renderer of `answer.code`: the code in `@stackra/ui`'s `CodeBlock`, copyable, in
 *          its language.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { CodeBlock } from "@stackra/ui/react";
import type { ReactElement } from "react";

import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";

/** A piece of code. */
export function AnswerCode({ language, code }: AnswerBlockProps<"answer.code">): ReactElement {
  return (
    <div data-slot="answer-code" data-language={language} dir="ltr">
      <CodeBlock code={code} language={language} isCopyable />
    </div>
  );
}
