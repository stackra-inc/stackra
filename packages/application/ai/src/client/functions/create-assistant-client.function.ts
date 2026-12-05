/**
 * Stackra file contract:
 * Purpose: `createAssistantClient(options)`, the headless assistant over a transport: it opens threads, checks and
 *          sends turns, sends decisions and ask replies, stops answers, runs the widget state machine
 *          (`reduceAssistantState`) on every transport status and server message, and hands each stream chunk to its
 *          listeners (the `useChat` bridge).
 * Boundary: no React, no DOM, no timer of its own. The server's `ready` names a new thread; opening another thread,
 *           or `replay_gone`, starts the thread over and tells `onReset` listeners (the hooks clear the messages). A
 *           decision token is pressed once: a second press sends nothing, until a `write_failed`, `rate_limited` or
 *           `busy` refusal naming it shows the press never took effect. A skipped frame shows an error (never
 *           silently); a `history` message reaches `onHistory`. Expired decisions are dropped. A refusal
 *           that names another message does not fail the current turn. After five failed connection attempts in a
 *           row the widget shows an error while the transport keeps retrying with its capped backoff. Ordering and de-duplication are the transport's (the `SeqGate`), so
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
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";
import type { HistoryTurn } from "#contracts/wire/history-turn.type";
import { AssistantMode } from "#contracts/wire/assistant-mode.enum";

/** A fresh client message id: a random UUID where the platform has one, else time, counter and randomness. */
const newClientId = (count: number): string =>
  `c_${
    (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}_${count}_${Math.random().toString(36).slice(2, 10)}`
  }`;

/** Refusals after which a pressed decision may be pressed again: the press never took effect. */
const RELEASES: ReadonlySet<string> = new Set([
  AssistantRefusal.WriteFailed,
  AssistantRefusal.RateLimited,
  AssistantRefusal.Busy,
]);

/** The decisions still open at `now`. */
const unexpired = (decisions: readonly DecisionRequest[], now: number): DecisionRequest[] =>
  decisions.filter((decision) => Date.parse(decision.expiresAt) > now);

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
  const refusalListeners = new Set<(code: AssistantRefusal, ref: string | undefined) => void>();
  const resetListeners = new Set<() => void>();
  const skippedListeners = new Set<(kind: "chunk" | "state" | "unknown") => void>();
  const historyListeners = new Set<(turns: readonly HistoryTurn[]) => void>();
  const pressed = new Set<string>();
  let sent = 0;
  let lastClientId: string | undefined;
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

  /** Starts the thread over on this side: no run, no decisions, no pressed tokens; the listeners clear too. */
  const reset = (): void => {
    pressed.clear();
    apply({ type: "reset" });
    for (const listener of resetListeners) listener();
  };

  /** Writes a message, or false when the transport refuses it or the message fails its schema. */
  const write = (message: Parameters<typeof transport.send>[0]): boolean => {
    try {
      return transport.send(message);
    } catch {
      return false;
    }
  };

  const offStatus = transport.onStatus((status) =>
    apply({ type: "transport", status, refusal: transport.refusal }),
  );
  const offNotices = transport.onNotice((notice) => {
    if (notice.type === "thread") apply({ type: "thread", threadId: notice.threadId });
    else if (notice.type === "reset") reset();
    else if (notice.type === "attempt") apply({ type: "attempt", failures: notice.failures });
    else if (notice.type === "skipped") {
      apply({ type: "skipped" });
      for (const listener of skippedListeners) listener(notice.kind);
    }
  });
  const offMessages = transport.subscribe((message) => {
    if (message.type === "chunk") {
      apply({ type: "chunk", runId: message.runId, chunkType: message.chunk.type });
      for (const listener of chunkListeners) listener(message.chunk, message.runId);
    } else if (message.type === "history") {
      for (const listener of historyListeners) listener(message.turns);
    } else if (message.type === "state")
      apply({
        type: "state",
        state: { ...message.state, decisions: unexpired(message.state.decisions, Date.now()) },
      });
    else if (message.type === "refused") {
      const affectsTurn = message.ref === undefined || message.ref === lastClientId;
      if (message.ref !== undefined && RELEASES.has(message.code)) pressed.delete(message.ref);
      apply({ type: "refused", code: message.code, affectsTurn });
      for (const listener of refusalListeners) listener(message.code, message.ref);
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
      const clientId = newClientId(sent);
      const isWritten = write({
        type: "send",
        clientId,
        text: check.text,
        attachments: [...(input.attachments ?? [])],
        mode: input.mode ?? AssistantMode.Ask,
      });
      if (!isWritten) return { ok: false, reason: "offline" };
      lastClientId = clientId;
      apply({ type: "sent" });
      return { ...check, clientId };
    },
    decide(answer) {
      if (pressed.has(answer.token)) return false;
      const isWritten = write({ type: "decide", ...answer });
      if (isWritten) pressed.add(answer.token);
      return isWritten;
    },
    reply: ({ askId, values, text, skip }) =>
      write({
        type: "reply",
        askId,
        ...(values === undefined ? {} : { values: [...values] }),
        ...(text === undefined ? {} : { text }),
        ...(skip === true ? { skip: true as const } : {}),
      }),
    stop: () => write({ type: "stop" }),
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
    onSkipped(listener) {
      skippedListeners.add(listener);
      return () => skippedListeners.delete(listener);
    },
    onHistory(listener) {
      historyListeners.add(listener);
      return () => historyListeners.delete(listener);
    },
    onReset(listener) {
      resetListeners.add(listener);
      return () => resetListeners.delete(listener);
    },
    close() {
      offStatus();
      offNotices();
      offMessages();
      transport.close();
      listeners.clear();
      chunkListeners.clear();
      refusalListeners.clear();
      resetListeners.clear();
      skippedListeners.clear();
      historyListeners.clear();
    },
  };
}
