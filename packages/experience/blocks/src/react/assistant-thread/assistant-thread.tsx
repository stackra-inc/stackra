/**
 * Stackra file contract:
 * Purpose: `AssistantThread`, the conversation: each message as a `ChatMessage` (the person's at the reading end, the
 *          assistant's beside its mark, named by the product's name), its parts in order, a "Thinking…" stand-in while
 *          the answer has not started, the failed answer in words, and the decisions waiting for the person; with no
 *          message yet, the greeting and the page's starter questions, which send when chosen, and any decision that
 *          already waits (a run started elsewhere, or a reload with no turns).
 * Boundary: a block under `AssistantProvider`; `useChat` owns the messages (ADR 0538 decision 15), and the thread only
 *           draws them. `MessageScroller` keeps the newest answer in view and counts what arrives while the person
 *           reads back. A stream error the client raised for a skipped frame (`part_not_shown`) says so, never
 *           silently (ADR 0538, amendment of 2026-12-05). It gives the blocks below it the host's verbs plus `prompt`
 *           (a follow-up sent as the person's message) and `reply` (the answer to an ask). A streamed answer is not read
 *           word by word: the log does not announce (`isLive` false), and a polite status says "<name> answered." once
 *           when each answer finishes (STA-3317, WCAG 2.2 SC 4.1.3), never for an answer that was already there (the
 *           thread mounted on it, or a history rebuild brought it back).
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 15, 31 and 32, amendment of 2026-12-05); WCAG 2.2 SC 1.3.1, 4.1.3.
 */
import { AssistantContext, useAssistant } from "@stackra/ai/hooks";
import { ChatMessage, MessageScroller, PromptSuggestions, AssistantMark } from "@stackra/ui/react";
import { useContext, useEffect, useState, type ReactElement } from "react";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { AssistantDecisions } from "#react/assistant-decisions/assistant-decisions";
import { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
import { AssistantParts } from "#react/assistant-thread/assistant-parts";
import type { AssistantThreadProps } from "#react/assistant-thread/assistant-thread.props";
import { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/** The error text the client streams for a frame it could not show. */
const NOT_SHOWN = "part_not_shown";

/** The assistant's conversation. */
export function AssistantThread({ className }: AssistantThreadProps): ReactElement {
  const { messages, status, error, send, reply } = useAssistant();
  const { name, greeting, starters, t } = useAssistantIdentity();
  const host = useContext(AssistantHostContext);
  const client = useContext(AssistantContext)?.client;
  // The last message that was already there: at mount, and after each history rebuild (a reload, a thread switch).
  const [quietId, setQuietId] = useState<string | undefined>(() => messages.at(-1)?.id);
  useEffect(() => client?.onHistory((turns) => setQuietId(turns.at(-1)?.id)), [client]);
  const verbs = { ...host, prompt: (text: string) => void send({ text }), reply };
  const root = ["grid min-h-0 content-start gap-3", className].filter(Boolean).join(" ");
  const failure =
    error === undefined ? null : (
      <p role="alert" data-slot="assistant-thread-error" className="m-0 text-sm text-danger">
        {t(error.message === NOT_SHOWN ? K.part_not_shown : K.answer_error)}
      </p>
    );
  if (messages.length === 0)
    return (
      <div data-slot="assistant-thread" data-empty="" className={root}>
        <p dir="auto" data-slot="assistant-greeting" className="m-0 text-sm text-muted">
          {greeting ?? t(K.empty, { name })}
        </p>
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
      </div>
    );
  const last = messages.at(-1);
  // The answer has been asked for and nothing has streamed yet: a "Thinking…" stand-in holds its place.
  const isWaiting = status === "submitted" && last?.role === "user";
  // Once per finished answer: the words appear when the answer ends and clear when the next one is asked for, so the
  // polite region reads each answer's end exactly once (derived, never set from an effect).
  // An answer that was already there (the thread mounted on it, or a history rebuild brought it back) is not new:
  // it is never announced as just answered.
  const announcement =
    status === "ready" && last?.role === "assistant" && last.id !== quietId
      ? t(K.answer_done, { name })
      : "";
  const avatar = <AssistantMark size="md" />;
  return (
    <AssistantHostContext.Provider value={verbs}>
      <div data-slot="assistant-thread" className={root}>
        <p role="status" data-slot="assistant-announcer" className="sr-only">
          {announcement}
        </p>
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
      </div>
    </AssistantHostContext.Provider>
  );
}
