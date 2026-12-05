/**
 * Stackra file contract:
 * Purpose: `NativeAnswerKpi`, the phone's `answer.kpi`: one figure with its unit, its change in words and its date.
 * Boundary: a document block drawn through the native `DocumentRenderer`; values are resolved on the server, an unresolved ref shows as a dash (`refText`). The platform Text sets each line's direction from its own script.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Kpi, Text } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** K: the answer words. */
const K = BLOCKS_KEYS.blocks.answer;

/** The change words by direction. */
const CHANGE = Object.freeze({
  up: K.change_up,
  down: K.change_down,
  flat: K.change_flat,
} as const);

/** A key figure, on a phone. */
export function NativeAnswerKpi({
  label,
  value,
  unit,
  change,
  asOf,
}: AnswerBlockProps<"answer.kpi">): ReactElement {
  const t = useNativeBlocksText();
  const figure = unit === undefined ? refText(value) : `${refText(value)} ${unit}`;
  return (
    <Kpi
      label={<Text type="small">{label}</Text>}
      value={figure}
      {...(change === undefined
        ? {}
        : {
            badge: (
              <Text type="small">
                {t(CHANGE[change.direction], { value: refText(change.value) })}
              </Text>
            ),
          })}
      {...(asOf === undefined ? {} : { comparison: t(K.as_of, { date: asOf }) })}
    />
  );
}
