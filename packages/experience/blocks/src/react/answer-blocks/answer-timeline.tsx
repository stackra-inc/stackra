/**
 * Stackra file contract:
 * Purpose: `AnswerTimeline`, the web renderer of `answer.timeline`: up to eight dated events as `@stackra/ui`'s
 *          `Timeline`.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Timeline } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** The dated events of an answer, in order. */
export function AnswerTimeline({ items }: AnswerBlockProps<"answer.timeline">): ReactElement {
  const t = useBlocksText();
  return (
    <div data-slot="answer-timeline">
      <Timeline
        label={t(K.timeline)}
        variant="compact"
        items={items.map((item, index) => ({
          id: String(index),
          title: <span dir="auto">{item.title}</span>,
          at: refText(item.at),
          ...(item.detail === undefined ? {} : { body: <span dir="auto">{item.detail}</span> }),
        }))}
      />
    </div>
  );
}
