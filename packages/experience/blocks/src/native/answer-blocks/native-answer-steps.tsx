/**
 * Stackra file contract:
 * Purpose: `NativeAnswerSteps`, the phone's `answer.steps`: a plan's steps, each with its state in words.
 * Boundary: a document block; `PlanView` has no native part yet, so each step is a line with the `ui::plan_view.*` state words, the same words the web part shows.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import { Stack, Text } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { NATIVE_PART_KEYS } from "#core/constants/native-part-keys.constant";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/** P: the plan words of `@stackra/ui`. */
const P = NATIVE_PART_KEYS.ui.plan_view;

/** A plan's steps, on a phone. */
export function NativeAnswerSteps({ items }: AnswerBlockProps<"answer.steps">): ReactElement {
  const t = useNativeBlocksText();
  // A key per step from its title and how often that title came before, so equal titles never share one.
  const seen = new Map<string, number>();
  const keys = items.map((item) => {
    const count = seen.get(item.title) ?? 0;
    seen.set(item.title, count + 1);
    return `${item.title}#${count}`;
  });
  return (
    <Stack testID="answer-steps" accessibilityLabel={t(P.label)} gap="xs">
      {items.map((item, index) => (
        <Text key={keys[index]} type="small">
          {`${index + 1}. ${item.title} · ${t(P[item.state])}`}
        </Text>
      ))}
    </Stack>
  );
}
