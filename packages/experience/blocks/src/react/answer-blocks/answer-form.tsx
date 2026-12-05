/**
 * Stackra file contract:
 * Purpose: `AnswerForm`, the web renderer of `answer.form`: the values the assistant filled for an action, read back
 *          as a list, and the button that hands the action and its values to the host to run.
 * Boundary: a web answer block, drawn by `DocumentRenderer` from a checked and localised `data-blocks` node; it
 *           reads no hook but the package's words and the host's verbs, and every value keeps its own direction
 *           (`dir="auto"`). The host runs the action under the person's own permissions; the block writes nothing
 *           (ADR 0021).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 21, 22 and 32); ADR 0110 (decision 6).
 */
import type { Json } from "@stackra/contracts";
import { Button, PropertyList } from "@stackra/ui/react";
import { useContext, useId, type ReactElement } from "react";

import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#react/answer-blocks/answer-block-props.type";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** A prepared action, ready for the person to send. */
export function AnswerForm({
  id,
  actionKey,
  values,
  submitLabel,
}: AnswerBlockProps<"answer.form">): ReactElement {
  const { runAction } = useContext(AssistantHostContext);
  // The model's id never reaches the DOM as it is: a page-unique prefix keeps it from clobbering `window[id]` or
  // repeating another element's id; the model's id stays readable in `data-form`.
  const domId = useId();
  const entries = Object.entries(values);
  return (
    <form
      data-slot="answer-form"
      data-action={actionKey}
      id={`${domId}form`}
      data-form={id}
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        runAction?.(actionKey, values as Readonly<Record<string, Json>>);
      }}
    >
      <PropertyList
        items={entries.map(([key, value]) => ({
          id: key,
          label: key,
          value: <span dir="auto">{refText(value)}</span>,
        }))}
      />
      {runAction === undefined ? null : (
        <Button type="submit" size="sm">
          <span dir="auto">{submitLabel}</span>
        </Button>
      )}
    </form>
  );
}
