/**
 * Stackra file contract:
 * Purpose: `AnswerProperties`, the web renderer of `answer.properties`: label and value pairs as `@stackra/ui`'s
 *          `PropertyList`.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { PropertyList } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";

/** Label and value pairs. */
export function AnswerProperties({ items }: AnswerBlockProps<"answer.properties">): ReactElement {
  return (
    <div data-slot="answer-properties">
      <PropertyList
        items={items.map((item, index) => ({
          id: String(index),
          label: item.label,
          value: <span dir="auto">{refText(item.value)}</span>,
        }))}
      />
    </div>
  );
}
