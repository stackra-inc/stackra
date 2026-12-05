/**
 * Stackra file contract:
 * Purpose: `AssistantTransport`, what the assistant client talks through, whatever carries it (a WebSocket, SSE, the
 *          in-memory mock): connect to a thread (sending `hello` with the last applied `seq`), write a client message,
 *          hear server messages in `seq` order without duplicates, follow the status, and close.
 * Boundary: a type only. A transport delivers each sequenced message once, in order (it owns the `SeqGate`), and
 *           refuses a write unless open (`send` returns false; nothing is queued). It never reads React or the DOM.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12, 13 and 14).
 */
import type { TransportStatus } from "#client/enums/transport-status.enum";
import type { AssistantHello } from "#client/types/assistant-hello.type";
import type { TransportNotice } from "#client/types/transport-notice.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** One assistant connection. */
export interface AssistantTransport {
  /** Where the connection stands. */
  readonly status: TransportStatus;

  /** The last `seq` applied; the next `hello` resumes after it. */
  readonly lastSeq: number;

  /** The refusal that closed the connection for good, if one did. */
  readonly refusal: AssistantRefusal | undefined;

  /** Opens (or re-opens) the connection to a thread; `hello` carries `after: lastSeq` when it is above 0. */
  readonly connect: (hello: AssistantHello) => void;

  /** Updates the page context the next `hello` carries. */
  readonly setPageContext: (pageContext: PageContextV1 | undefined) => void;

  /** Writes one message when open; false (and nothing queued) otherwise. Throws on a message the schema refuses. */
  readonly send: (message: Exclude<AssistantClientMessage, { type: "hello" }>) => boolean;

  /** Hears every applied server message; returns the unsubscribe. */
  readonly subscribe: (listener: (message: AssistantServerMessage) => void) => () => void;

  /** Hears every status change; returns the unsubscribe. */
  readonly onStatus: (listener: (status: TransportStatus) => void) => () => void;

  /** Hears every notice: attempts, the thread the server named, a reset, a skipped frame. */
  readonly onNotice: (listener: (notice: TransportNotice) => void) => () => void;

  /** Closes for good. */
  readonly close: () => void;
}
