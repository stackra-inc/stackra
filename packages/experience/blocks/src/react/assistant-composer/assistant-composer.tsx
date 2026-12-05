/**
 * Stackra file contract:
 * Purpose: `AssistantComposer`, where the person writes to the assistant: `@stackra/ui`'s `PromptInput` with Stop
 *          while an answer runs, the product's disclosure under it, and the reason in words when a send is refused.
 * Boundary: a block under `AssistantProvider`; dictation is offered only when `useDictation` loads an adapter
 *           the server's rules allow (never a cloud one for a minor), and the words land in the box, never sent
 *           unread. It sends through `useAssistant().send`, which checks the send rule first,
 *           so a refused send keeps the text in the box and adds no message (ADR 0538 decision 15). A send whose write
 *           then fails (a refusal before anything streams) puts its text back in an empty box. Locked while the
 *           conversation is closed. The refusal line is an alert, read at once (WCAG 2.2 SC 3.3.1, 4.1.3).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 15, 31 and 32); WCAG 2.2 SC 3.3.1, 4.1.3.
 */
import { AssistantClientState } from "@stackra/ai/client";
import { PromptInput, VoiceInput } from "@stackra/ui/react";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { useComposerState } from "#react/hooks/use-composer-state";
import type { AssistantComposerProps } from "#react/assistant-composer/assistant-composer.props";
import { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The composer of the assistant. */
export function AssistantComposer({ maxLength, className }: AssistantComposerProps): ReactElement {
  const { name, disclosure, locale, t } = useAssistantIdentity();
  const { text, problem, status, state, stop, port, dictationRefused, submit, onType, addWords } =
    useComposerState(maxLength);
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
        onValueChange={onType}
        label={t(K.input, { name })}
        placeholder={t(K.placeholder, { name })}
        status={status}
        isDisabled={state === AssistantClientState.Closed}
        onSubmit={submit}
        onStop={stop}
        startActions={
          port === undefined ? undefined : (
            <VoiceInput
              transcriber={port}
              locale={locale}
              size="sm"
              isStatusVisible={false}
              onTranscript={addWords}
            />
          )
        }
        footer={
          <span dir="auto">
            {disclosure}
            {dictationRefused ? (
              <span data-slot="assistant-dictation-refused" className="block text-muted">
                {t(K.dictation_device_only)}
              </span>
            ) : null}
          </span>
        }
      />
    </div>
  );
}
