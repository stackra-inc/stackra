/**
 * Stackra file contract:
 * Purpose: `AssistantComposer`, where the person writes to the assistant: `@stackra/ui`'s `PromptInput` with Stop
 *          while an answer runs, the product's disclosure under it, and the reason in words when a send is refused.
 * Boundary: a block under `AssistantProvider`; it sends through `useAssistant().send`, which checks the send rule first,
 *           so a refused send keeps the text in the box and adds no message (ADR 0538 decision 15). A send whose write
 *           then fails (a refusal before anything streams) puts its text back in an empty box. Locked while the
 *           conversation is closed. The refusal line is an alert, read at once (WCAG 2.2 SC 3.3.1, 4.1.3).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 15, 31 and 32); WCAG 2.2 SC 3.3.1, 4.1.3.
 */
import { AssistantClientState } from "@stackra/ai/client";
import type { SendCheck } from "@stackra/ai/client";
import { AssistantRefusal } from "@stackra/ai/contracts";
import { AssistantContext, useAssistant } from "@stackra/ai/hooks";
import { PromptInput } from "@stackra/ui/react";
import { useContext, useEffect, useState, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { AssistantComposerProps } from "#react/assistant-composer/assistant-composer.props";
import { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The refusals that mean a send never reached the run, so its text goes back in the box. */
const SEND_FAILURES: ReadonlySet<string> = new Set([
  AssistantRefusal.WriteFailed,
  AssistantRefusal.Busy,
  AssistantRefusal.RateLimited,
  AssistantRefusal.OverBudget,
  AssistantRefusal.ModeNotOffered,
  AssistantRefusal.InvalidMessage,
]);

/** Why a send was refused. */
type SendProblem = Extract<SendCheck, { readonly ok: false }>["reason"];

/** The composer of the assistant. */
export function AssistantComposer({ maxLength, className }: AssistantComposerProps): ReactElement {
  const { send, stop, status, state } = useAssistant(maxLength === undefined ? {} : { maxLength });
  const { name, disclosure, t } = useAssistantIdentity();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<SendProblem | undefined>(undefined);
  // The text of a send on its way: the box clears at once, and the text comes back if the write fails before the
  // server streams anything (a failed POST, a busy thread, a rate limit), so the person never loses what they typed.
  const [, setPending] = useState<string | null>(null);
  const client = useContext(AssistantContext)?.client;
  useEffect(() => {
    if (client === undefined) return undefined;
    const offChunk = client.onChunk(() => setPending(null));
    const offRefusal = client.onRefusal((code) => {
      if (!SEND_FAILURES.has(code)) return;
      setPending((held) => {
        if (held !== null) setText((now) => (now === "" ? held : now));
        return null;
      });
    });
    return () => {
      offChunk();
      offRefusal();
    };
  }, [client]);
  const submit = (value: string) => {
    const check = send({ text: value });
    setProblem(check.ok ? undefined : check.reason);
    if (check.ok) {
      setPending(value);
      setText("");
    }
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
