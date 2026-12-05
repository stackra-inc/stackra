/**
 * Stackra file contract:
 * Purpose: `createFallbackTransport(primary, fallback, failures?)`, WebSocket first and SSE as the fallback (ADR 0538
 *          decision 13): it connects through the primary transport, and when that has reported `failures` failed
 *          connection attempts (two by default) without ever opening, it closes the primary and carries on through
 *          the fallback, resuming after the last applied `seq`. Attempts are counted from the carrier's own
 *          `attempt` notices, never from status changes (a repeated status is not re-announced). Once the primary has opened, a later drop is the primary's own to reconnect.
 * Boundary: wraps two `AssistantTransport` factories and keeps its own `SeqGate`, so a message the fallback replays
 *           that the primary already delivered is never shown twice. A refusal close of the primary is final and is
 *           not retried over the fallback (asking again cannot change it).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 13, and the Enforcement of 1.7).
 */
import type { TransportStatus } from "#client/enums/transport-status.enum";
import { createSeqGate } from "#client/functions/create-seq-gate.function";
import type { AssistantHello } from "#client/types/assistant-hello.type";
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { TransportNotice } from "#client/types/transport-notice.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/**
 * A transport that falls back from `primary` to `fallback`.
 *
 * @example
 * const transport = createFallbackTransport(
 *   () => createSocketTransport({ url: "wss://app.example.com/assistant" }),
 *   (after) => createSseTransport({ url: "https://app.example.com/assistant/sse", after }),
 * );
 */
export function createFallbackTransport(
  primary: () => AssistantTransport,
  fallback: (after: number) => AssistantTransport,
  failures = 2,
): AssistantTransport {
  const messageListeners = new Set<(message: AssistantServerMessage) => void>();
  const statusListeners = new Set<(status: TransportStatus) => void>();
  const noticeListeners = new Set<(notice: TransportNotice) => void>();
  let hello: AssistantHello = { threadId: null };
  let hasOpened = false;
  let isFallback = false;
  let unwire: (() => void) | undefined;
  let active = primary();
  let gate = createSeqGate(active.lastSeq);

  /** Routes `transport`'s messages, statuses and notices to this transport's listeners. */
  const wire = (transport: AssistantTransport): void => {
    unwire?.();
    const offMessages = transport.subscribe((message) => {
      if (gate.check(message) === "duplicate") return;
      for (const listener of messageListeners) listener(message);
    });
    const offStatus = transport.onStatus((status) => {
      for (const listener of statusListeners) listener(status);
    });
    const offNotices = transport.onNotice((notice) => {
      if (notice.type === "reset") gate = createSeqGate(0);
      if (notice.type === "skipped")
        gate.check({ type: "state", seq: notice.seq } as AssistantServerMessage);
      if (notice.type === "thread") hello = { ...hello, threadId: notice.threadId };
      if (notice.type === "attempt" && notice.outcome === "opened") hasOpened = true;
      for (const listener of noticeListeners) listener(notice);
      if (notice.type === "attempt" && notice.outcome === "failed" && !isFallback && !hasOpened)
        if (notice.failures >= failures) switchToFallback();
    });
    unwire = () => {
      offMessages();
      offStatus();
      offNotices();
    };
  };

  function switchToFallback(): void {
    isFallback = true;
    unwire?.();
    const after = Math.max(gate.last, active.lastSeq);
    active.close();
    active = fallback(after);
    wire(active);
    active.connect(hello);
  }

  wire(active);

  return {
    get status() {
      return active.status;
    },
    get lastSeq() {
      return Math.max(gate.last, active.lastSeq);
    },
    get refusal() {
      return active.refusal;
    },
    connect(next) {
      if (hello.threadId !== null && hello.threadId !== next.threadId) gate = createSeqGate(0);
      hello = next;
      active.connect(next);
    },
    setPageContext(pageContext) {
      hello = { ...hello, pageContext };
      active.setPageContext(pageContext);
    },
    send: (message) => active.send(message),
    subscribe(listener) {
      messageListeners.add(listener);
      return () => messageListeners.delete(listener);
    },
    onStatus(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    onNotice(listener) {
      noticeListeners.add(listener);
      return () => noticeListeners.delete(listener);
    },
    close() {
      unwire?.();
      active.close();
      messageListeners.clear();
      statusListeners.clear();
      noticeListeners.clear();
    },
  };
}
