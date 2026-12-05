/**
 * Stackra file contract:
 * Purpose: `AnswerNoSource`, the web renderer of `answer.no_source`: `@stackra/ui`'s `NoSourceMarker` with the
 *          server's reason code in `data-reason`.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { NoSourceMarker } from "@stackra/ui/react";
import type { ReactElement } from "react";

import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";

/** The mark of an answer that cites no source. */
export function AnswerNoSource({ reason }: AnswerBlockProps<"answer.no_source">): ReactElement {
  return (
    <p data-slot="answer-no-source" data-reason={reason} className="m-0">
      <NoSourceMarker />
    </p>
  );
}
