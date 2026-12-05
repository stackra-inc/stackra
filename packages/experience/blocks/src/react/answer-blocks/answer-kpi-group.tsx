/**
 * Stackra file contract:
 * Purpose: `AnswerKpiGroup`, the web renderer of `answer.kpi_group`: up to six key figures in one `KpiGroup` band.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import { KpiGroup } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AnswerKpi } from "#react/answer-blocks/answer-kpi";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A band of key figures. */
export function AnswerKpiGroup({ items }: AnswerBlockProps<"answer.kpi_group">): ReactElement {
  const t = useBlocksText();
  return (
    <div data-slot="answer-kpi-group">
      <KpiGroup label={t(K.key_figures)}>
        {items.map((item) => (
          <AnswerKpi key={item.label} {...item} />
        ))}
      </KpiGroup>
    </div>
  );
}
