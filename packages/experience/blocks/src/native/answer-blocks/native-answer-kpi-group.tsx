/**
 * Stackra file contract:
 * Purpose: `NativeAnswerKpiGroup`, the phone's `answer.kpi_group`: several key figures under one named group.
 * Boundary: a document block; each figure is a `NativeAnswerKpi`.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { KpiGroup } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { NativeAnswerKpi } from "#native/answer-blocks/native-answer-kpi";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** A group of key figures, on a phone. */
export function NativeAnswerKpiGroup({
  items,
}: AnswerBlockProps<"answer.kpi_group">): ReactElement {
  const t = useNativeBlocksText();
  return (
    <KpiGroup label={t(K.key_figures)}>
      {items.map((item) => (
        <NativeAnswerKpi key={item.label} {...item} />
      ))}
    </KpiGroup>
  );
}
