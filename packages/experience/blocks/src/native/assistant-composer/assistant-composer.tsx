/**
 * Stackra file contract:
 * Purpose: `AssistantComposer` (native), where the person writes to the assistant on a phone: the native
 *          `PromptInput` with Stop while an answer runs, the product's disclosure under it, and the reason in words
 *          when a send is refused.
 * Boundary: a block under `AssistantProvider`; dictation is offered only when `useDictation` loads an adapter
 *           the server's rules allow (never a cloud one for a minor), and the words land in the box, never sent
 *           unread. It sends through `useAssistant().send`, which checks the send rule
 *           first, so a refused send keeps the text and adds no message. A send whose write then fails (a refusal
 *           before anything streams) puts its text back in an empty box, as on the web. Locked while the conversation
 *           is closed. The refusal line is an alert.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 15, 31 and 32); STA-3327; WCAG 2.2 SC 3.3.1, 4.1.3.
 */
import { AssistantClientState } from "@stackra/ai/client";
import { PromptInput, Stack, Text, VoiceInput } from "@stackra/ui/native";
import type { ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { useComposerState } from "#react/hooks/use-composer-state";
import type { AssistantComposerProps } from "#native/assistant-composer/assistant-composer.props";
import { useNativeAssistantIdentity } from "#native/hooks/use-native-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The composer of the assistant, on a phone. */
export function AssistantComposer({ maxLength }: AssistantComposerProps): ReactElement {
  const { name, disclosure, locale, t } = useNativeAssistantIdentity();
  const { text, problem, status, state, stop, port, dictationRefused, submit, onType, addWords } =
    useComposerState(maxLength);
  return (
    <Stack testID="assistant-composer" gap="xs">
      {problem === undefined ? null : (
        <Text type="small" tone="danger" accessibilityRole="alert">
          {t(K[`send_${problem}`])}
        </Text>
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
          <Text type="small" tone="muted">
            {dictationRefused ? `${disclosure} ${t(K.dictation_device_only)}` : disclosure}
          </Text>
        }
      />
    </Stack>
  );
}
