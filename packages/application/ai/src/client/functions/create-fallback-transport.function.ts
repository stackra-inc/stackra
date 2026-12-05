/**
 * Stackra file contract:
 * Purpose: `createFallbackTransport(primary, fallback, failures?)`, WebSocket first and SSE as the fallback (ADR 0538
 *          decision 13): it connects through the primary transport, and when that has failed `failures` times (two by
 *          default) without ever opening, it closes the primary and carries on through the fallback, resuming after
 *          the last applied `seq`. Once the primary has opened, a later drop is the primary's own to reconnect.
 * Boundary: wraps two `AssistantTransport` factories and keeps its own `SeqGate`, so a message the fallback replays
 *           that the primary already delivered is never shown twice. A refusal close of the primary is final and is
 *           not retried over the fallback (asking again cannot change it).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 13, and the Enforcement of 1.7).
 */
import { TransportStatus } from "#client/enums/transport-status.enum";
import { createSeqGate } from "#client/functions/create-seq-gate.function";
import type { AssistantHello } from "#client/types/assistant-hello.type";
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/**
 * A transport that falls back from `primary` to `fallback`.
 *
 * @example
 * const transport = createFallbackTransport(
 *   () => createSocketTransport({ url: "wss://app.example.com/assistant" }),
 *   () => createSseTransport({ url: "https://app.example.com/assistant/sse" }),
 * );
 */
export function createFallbackTransport(
  primary: () => AssistantTransport,
  fallback: (after: number) => AssistantTransport,
  failures = 2,
): AssistantTransport {
  const gate = createSeqGate();
  const messageListeners = new Set<(message: AssistantServerMessage) => void>();
  const statusListeners = new Set<(status: TransportStatus) => void>();
  let hello: AssistantHello = { threadId: null };
  let failed = 0;
  let hasOpened = false;
  let isFallback = false;
  let unwire: (() => void) | undefined;

  /** Routes `transport`'s messages and statuses to this transport's listeners. */
  const wire = (transport: AssistantTransport): void => {
    unwire?.();
    const offMessages = transport.subscribe((message) => {
      if (gate.check(message) === "duplicate") return;
      for (const listener of messageListeners) listener(message);
    });
    const offStatus = transport.onStatus((status) => {
      if (status === TransportStatus.Open) hasOpened = true;
      if (!isFallback && !hasOpened && status === TransportStatus.Reconnecting) {
        failed += 1;
        if (failed >= failures) {
          switchToFallback();
          return;
        }
      }
      for (const listener of statusListeners) listener(status);
    });
    unwire = () => {
      offMessages();
      offStatus();
    };
  };

  let active = primary();
  wire(active);

  function switchToFallback(): void {
    isFallback = true;
    unwire?.();
    active.close();
    active = fallback(gate.last);
    wire(active);
    active.connect(hello);
  }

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
    close() {
      unwire?.();
      active.close();
      messageListeners.clear();
      statusListeners.clear();
    },
  };
}
