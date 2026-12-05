/**
 * Stackra file contract:
 * Purpose: `AnswerKpi`, the web renderer of `answer.kpi`: one key figure as `@stackra/ui`'s `Kpi`, with its unit,
 *          its change in words and the date it is as of.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { Kpi } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** The change's words for each direction. */
const CHANGE = Object.freeze({
  up: K.change_up,
  down: K.change_down,
  flat: K.change_flat,
} as const);

/** One key figure. */
export function AnswerKpi({
  label,
  value,
  unit,
  change,
  asOf,
}: AnswerBlockProps<"answer.kpi">): ReactElement {
  const t = useBlocksText();
  const figure = unit === undefined ? refText(value) : `${refText(value)} ${unit}`;
  return (
    <div data-slot="answer-kpi" data-change={change?.direction}>
      <Kpi
        label={<span dir="auto">{label}</span>}
        value={figure}
        {...(change === undefined
          ? {}
          : {
              badge: (
                <span dir="auto">
                  {t(CHANGE[change.direction], { value: refText(change.value) })}
                </span>
              ),
            })}
        {...(asOf === undefined ? {} : { comparison: t(K.as_of, { date: asOf }) })}
      />
    </div>
  );
}
