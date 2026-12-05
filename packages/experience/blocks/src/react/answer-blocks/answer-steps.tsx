/**
 * Stackra file contract:
 * Purpose: `AnswerSteps`, the web renderer of `answer.steps`: the steps and their states as `@stackra/ui`'s
 *          `PlanView`.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { PlanView } from "@stackra/ui/react";
import type { ReactElement } from "react";

import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";

/** Steps and where each stands. */
export function AnswerSteps({ items }: AnswerBlockProps<"answer.steps">): ReactElement {
  return (
    <div data-slot="answer-steps">
      <PlanView
        steps={items.map((item, index) => ({
          id: String(index),
          title: item.title,
          state: item.state,
        }))}
      />
    </div>
  );
}
