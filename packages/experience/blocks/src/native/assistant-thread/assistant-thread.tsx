/**
 * Stackra file contract:
 * Purpose: `AssistantThread` (native), the conversation on a phone: each message as a native `ChatMessage` (the
 *          person's at the reading end, the assistant's beside its mark, named by the product's name), its parts in
 *          order, a "Thinking…" stand-in while the answer has not started, the failed answer in words, and the
 *          decisions waiting; with no message yet, the greeting and the page's starters, which send when chosen.
 * Boundary: a block under `AssistantProvider`; `useChat` owns the messages (ADR 0538 decision 15) and the thread only
 *           draws them, from the same hooks as the web thread. It gives the blocks below it the host's verbs plus
 *           `prompt` and `reply`. A streamed answer is not read word by word (`isLive` false); once each answer
 *           finishes, `AccessibilityInfo` announces "<name> answered." through `@stackra/ui/native`'s `announce` (VoiceOver
 *           and TalkBack alike), never for an answer that was already there (mounted on it, or rebuilt from history).
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 15, 31 and 32, amendment of 2026-12-05); STA-3327; WCAG 2.2 SC 4.1.3.
 */
import { AssistantContext, useAssistant } from "@stackra/ai/hooks";
import {
  AssistantMark,
  ChatMessage,
  MessageScroller,
  PromptSuggestions,
  Stack,
  Text,
  announce,
} from "@stackra/ui/native";
import { useContext, useEffect, useRef, useState, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { AssistantDecisions } from "#native/assistant-decisions/assistant-decisions";
import { AssistantParts } from "#native/assistant-thread/assistant-parts";
import { useNativeAssistantIdentity } from "#native/hooks/use-native-assistant-identity";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The error text the client streams for a frame it could not show. */
const NOT_SHOWN = "part_not_shown";

/** The assistant's conversation, on a phone. */
export function AssistantThread(): ReactElement {
  const { messages, status, error, send, reply } = useAssistant();
  const { name, greeting, starters, t } = useNativeAssistantIdentity();
  const host = useContext(AssistantHostContext);
  const client = useContext(AssistantContext)?.client;
  // The last message that was already there: at mount, and after each history rebuild.
  const [quietId, setQuietId] = useState<string | undefined>(() => messages.at(-1)?.id);
  useEffect(() => client?.onHistory((turns) => setQuietId(turns.at(-1)?.id)), [client]);
  const last = messages.at(-1);
  const finished =
    status === "ready" && last?.role === "assistant" && last.id !== quietId ? last.id : undefined;
  // Once per finished answer: the id it was announced for is kept, so a re-render never repeats it.
  const announced = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (finished === undefined || announced.current === finished) return;
    announced.current = finished;
    announce(t(K.answer_done, { name }));
  }, [finished, name, t]);
  const verbs = { ...host, prompt: (text: string) => void send({ text }), reply };
  const failure =
    error === undefined ? null : (
      <Text type="small" tone="danger" accessibilityRole="alert">
        {t(error.message === NOT_SHOWN ? K.part_not_shown : K.answer_error)}
      </Text>
    );
  if (messages.length === 0)
    return (
      <Stack testID="assistant-thread" gap="md">
        <Text tone="muted">{greeting ?? t(K.empty, { name })}</Text>
        {starters.length === 0 ? null : (
          <PromptSuggestions
            label={t(K.starters)}
            suggestions={starters.map((starter) => ({ id: starter.id, title: starter.prompt }))}
            onSelect={(suggestion) => void send({ text: suggestion.prompt ?? suggestion.title })}
            isDisabled={status !== "ready"}
          />
        )}
        <AssistantDecisions />
        {failure}
      </Stack>
    );
  const isWaiting = status === "submitted" && last?.role === "user";
  const avatar = <AssistantMark size="md" />;
  return (
    <AssistantHostContext.Provider value={verbs}>
      <Stack testID="assistant-thread" gap="md" className="min-h-0 flex-1">
        <MessageScroller label={name} isLive={false}>
          {messages.map((message) => {
            const isAssistant = message.role !== "user";
            return (
              <ChatMessage
                key={message.id}
                from={isAssistant ? "assistant" : "user"}
                authorLabel={isAssistant ? name : t(K.you)}
                avatar={isAssistant ? avatar : undefined}
                isLoading={isAssistant && message.parts.length === 0}
              >
                <AssistantParts parts={message.parts} />
              </ChatMessage>
            );
          })}
          {isWaiting ? (
            <ChatMessage
              key="waiting"
              from="assistant"
              authorLabel={name}
              avatar={avatar}
              isLoading
            />
          ) : null}
        </MessageScroller>
        <AssistantDecisions />
        {failure}
      </Stack>
    </AssistantHostContext.Provider>
  );
}
