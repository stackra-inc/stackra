/**
 * Stackra file contract:
 * Purpose: `useAssistant(options?)`, the assistant for a component: AI SDK `useChat` over the kit client (through
 *          `toChatTransport`) for the messages, the client's snapshot for widget state and decisions, and send,
 *          stop, regenerate, decide and reply.
 * Boundary: a React hook with no DOM, so web and React Native share it (ADR 0538 decision 14). `useChat` owns the
 *           messages, the client owns widget state and decisions (decision 15). A send is checked by the send rule
 *           before `useChat` adds the person's message, so a refused send leaves no orphan message.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15, 16, 18 and 23).
 */
import { useChat } from "@ai-sdk/react";
import { useMemo, useSyncExternalStore } from "react";

import { checkSend } from "#client/functions/check-send.function";
import { toChatTransport } from "#client/functions/to-chat-transport.function";
import { useAssistantContext } from "#hooks/use-assistant-context";
import type { UseAssistantResult } from "#hooks/use-assistant-result.type";

/**
 * The assistant for one component: messages, widget state, decisions and the actions on them.
 *
 * @param options.maxLength - the composer's longest message; 2000 when absent (ask mode).
 * @example
 * const { messages, send, decisions, decide } = useAssistant();
 * send({ text: "Which orders are late?" });
 */
export function useAssistant(options?: { readonly maxLength?: number }): UseAssistantResult {
  const { client, pageContext } = useAssistantContext();
  const transport = useMemo(() => toChatTransport(client), [client]);
  const chat = useChat({ transport });
  const snapshot = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const maxLength = options?.maxLength ?? 2000;
  return {
    messages: chat.messages,
    status: chat.status,
    error: chat.error,
    state: snapshot.state,
    decisions: snapshot.decisions,
    refusal: snapshot.refusal,
    pageContext,
    send(input) {
      const check = checkSend(input.text, client.getSnapshot(), maxLength);
      if (check.ok)
        void chat.sendMessage(
          { text: check.text },
          { body: { mode: input.mode, attachments: input.attachments } },
        );
      return check;
    },
    stop: () => void chat.stop(),
    regenerate: () => void chat.regenerate(),
    decide: (answer) => client.decide(answer),
    reply: (reply) => client.reply(reply),
  };
}
