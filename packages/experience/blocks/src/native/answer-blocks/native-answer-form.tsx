/**
 * Stackra file contract:
 * Purpose: `NativeAnswerForm`, the phone's `answer.form`: the values an action would run with, and the submit button when the host can run actions.
 * Boundary: a document block; the press hands the action key and the values to the host's `runAction`, which applies the action's own approval floor (ADR 0021): the button's label is the model's and is never consent to a write.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 21, 22 and 32: catalogue v1 and `@stackra/blocks/native/assistant`); ADR 0110
 *                     (decision 3: no code over the wire); STA-3327.
 */
import type { Json } from "@stackra/contracts";
import { Button, PropertyList, Stack } from "@stackra/ui/native";
import { useContext, type ReactElement } from "react";

import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** An action's values with its submit button, on a phone. */
export function NativeAnswerForm({
  actionKey,
  values,
  submitLabel,
}: AnswerBlockProps<"answer.form">): ReactElement {
  const { runAction } = useContext(AssistantHostContext);
  return (
    <Stack testID="answer-form" gap="sm">
      <PropertyList
        items={Object.entries(values).map(([key, value]) => ({
          id: key,
          label: key,
          value: refText(value),
        }))}
      />
      {runAction === undefined ? null : (
        <Button
          size="sm"
          onPress={() => runAction(actionKey, values as Readonly<Record<string, Json>>)}
        >
          {submitLabel}
        </Button>
      )}
    </Stack>
  );
}
