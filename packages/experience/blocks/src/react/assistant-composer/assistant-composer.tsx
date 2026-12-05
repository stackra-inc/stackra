/**
 * Stackra file contract:
 * Purpose: `AssistantComposer`, where the person writes to the assistant: `@stackra/ui`'s `PromptInput` with Stop
 *          while an answer runs, the product's disclosure under it, and the reason in words when a send is refused.
 * Boundary: a block under `AssistantProvider`; it sends through `useAssistant().send`, which checks the send rule first,
 *           so a refused send keeps the text in the box and adds no message (ADR 0538 decision 15). Locked while the
 *           conversation is closed. The refusal line is an alert, read at once (WCAG 2.2 SC 3.3.1, 4.1.3).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 15, 31 and 32); WCAG 2.2 SC 3.3.1, 4.1.3.
 */
import { AssistantClientState } from "@stackra/ai/client";
import type { SendCheck } from "@stackra/ai/client";
import { useAssistant } from "@stackra/ai/hooks";
import { PromptInput } from "@stackra/ui/react";
import { useState, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AssistantComposerProps } from "#react/assistant-composer/assistant-composer.props";
import { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** Why a send was refused. */
type SendProblem = Extract<SendCheck, { readonly ok: false }>["reason"];

/** The composer of the assistant. */
export function AssistantComposer({ maxLength, className }: AssistantComposerProps): ReactElement {
  const { send, stop, status, state } = useAssistant(maxLength === undefined ? {} : { maxLength });
  const { name, disclosure, t } = useAssistantIdentity();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<SendProblem | undefined>(undefined);
  const submit = (value: string) => {
    const check = send({ text: value });
    setProblem(check.ok ? undefined : check.reason);
    if (check.ok) setText("");
  };
  return (
    <div
      data-slot="assistant-composer"
      data-problem={problem}
      className={["grid w-full gap-1", className].filter(Boolean).join(" ")}
    >
      {problem === undefined ? null : (
        <p role="alert" data-slot="assistant-composer-problem" className="m-0 text-sm text-danger">
          {t(K[`send_${problem}`])}
        </p>
      )}
      <PromptInput
        value={text}
        onValueChange={(value) => {
          setText(value);
          if (problem !== undefined) setProblem(undefined);
        }}
        label={t(K.input, { name })}
        placeholder={t(K.placeholder, { name })}
        status={status}
        isDisabled={state === AssistantClientState.Closed}
        onSubmit={submit}
        onStop={stop}
        footer={<span dir="auto">{disclosure}</span>}
      />
    </div>
  );
}
