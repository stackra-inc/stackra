/**
 * Stackra file contract:
 * Purpose: `createAssistantClient(options)`, the headless assistant over a transport: it opens threads, checks and
 *          sends turns, sends decisions and ask replies, stops answers, runs the widget state machine
 *          (`reduceAssistantState`) on every transport status and server message, and hands each stream chunk to its
 *          listeners (the `useChat` bridge).
 * Boundary: no React, no DOM, no timer of its own. Ordering and de-duplication are the transport's (the `SeqGate`), so
 *           the client sees each message once. A write the transport refuses (not open) is never retried later.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 13, 14, 15, 18 and 23).
 */
import type { UIMessageChunk } from "ai";

import { AssistantClientState } from "#client/enums/assistant-client-state.enum";
import { checkSend } from "#client/functions/check-send.function";
import { reduceAssistantState } from "#client/functions/reduce-assistant-state.function";
import type { AssistantClient } from "#client/types/assistant-client.type";
import type { AssistantClientOptions } from "#client/types/assistant-client-options.type";
import type { AssistantEvent } from "#client/types/assistant-event.type";
import type { AssistantSnapshot } from "#client/types/assistant-snapshot.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import { AssistantMode } from "#contracts/wire/assistant-mode.enum";

/**
 * A headless assistant client.
 *
 * @example
 * const client = createAssistantClient({ transport: createSocketTransport({ url }) });
 * client.open(null, pageContext);
 * client.send({ text: "What sold best today?" });
 */
export function createAssistantClient(options: AssistantClientOptions): AssistantClient {
  const { transport } = options;
  const maxLength = options.maxLength ?? 2000;
  const listeners = new Set<() => void>();
  const chunkListeners = new Set<(chunk: UIMessageChunk, runId: string) => void>();
  const refusalListeners = new Set<(code: AssistantRefusal) => void>();
  let sent = 0;
  let currentPage: PageContextV1 | undefined;
  let snapshot: AssistantSnapshot = {
    state: AssistantClientState.Connecting,
    transport: transport.status,
    threadId: null,
    runId: undefined,
    decisions: [],
    refusal: undefined,
  };

  const apply = (event: AssistantEvent): void => {
    const next = reduceAssistantState(snapshot, event);
    if (next === snapshot) return;
    snapshot = next;
    for (const listener of listeners) listener();
  };

  const offStatus = transport.onStatus((status) =>
    apply({ type: "transport", status, refusal: transport.refusal }),
  );
  const offMessages = transport.subscribe((message) => {
    if (message.type === "chunk") {
      apply({ type: "chunk", runId: message.runId, chunkType: message.chunk.type });
      for (const listener of chunkListeners) listener(message.chunk, message.runId);
    } else if (message.type === "state") apply({ type: "state", state: message.state });
    else if (message.type === "refused") {
      apply({ type: "refused", code: message.code });
      for (const listener of refusalListeners) listener(message.code);
    }
  });

  return {
    open(threadId, pageContext) {
      currentPage = pageContext ?? currentPage;
      snapshot = { ...snapshot, threadId };
      transport.connect({ threadId, pageContext: currentPage });
    },
    setPageContext(pageContext) {
      currentPage = pageContext;
      transport.setPageContext(pageContext);
    },
    send(input) {
      const check = checkSend(input.text, snapshot, maxLength);
      if (!check.ok) return check;
      sent += 1;
      const isWritten = transport.send({
        type: "send",
        clientId: `c_${Date.now().toString(36)}_${sent}`,
        text: check.text,
        attachments: [...(input.attachments ?? [])],
        mode: input.mode ?? AssistantMode.Ask,
      });
      if (!isWritten) return { ok: false, reason: "offline" };
      apply({ type: "sent" });
      return check;
    },
    decide: (answer) => transport.send({ type: "decide", ...answer }),
    reply: ({ askId, values, text, skip }) =>
      transport.send({
        type: "reply",
        askId,
        ...(values === undefined ? {} : { values: [...values] }),
        ...(text === undefined ? {} : { text }),
        ...(skip === true ? { skip: true as const } : {}),
      }),
    stop: () => transport.send({ type: "stop" }),
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onChunk(listener) {
      chunkListeners.add(listener);
      return () => chunkListeners.delete(listener);
    },
    onRefusal(listener) {
      refusalListeners.add(listener);
      return () => refusalListeners.delete(listener);
    },
    close() {
      offStatus();
      offMessages();
      transport.close();
      listeners.clear();
      chunkListeners.clear();
      refusalListeners.clear();
    },
  };
}
