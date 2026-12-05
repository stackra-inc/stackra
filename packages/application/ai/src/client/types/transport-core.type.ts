/**
 * Stackra file contract:
 * Purpose: `TransportCore`, the part every assistant transport shares: its status and listeners, the `SeqGate`, the
 *          refusal it was closed with, the checked `hello` and outgoing frames, and the parse of each incoming frame.
 * Boundary: a type only; `createTransportCore` builds one, and the socket, SSE and mock transports wrap it, so the
 *           ordering and refusal rules exist once.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 13).
 */
import type { TransportStatus } from "#client/enums/transport-status.enum";
import type { AssistantHello } from "#client/types/assistant-hello.type";
import type { TransportNotice } from "#client/types/transport-notice.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** The shared state and rules of a transport. */
export interface TransportCore {
  /** Where the connection stands. */
  readonly status: TransportStatus;

  /** The last applied `seq`. */
  readonly lastSeq: number;

  /** The refusal that closed the connection for good, if one did. */
  readonly refusal: AssistantRefusal | undefined;

  /** The thread and page context of the latest `connect`. */
  hello: AssistantHello;

  /** Moves to `status` and tells the listeners once. */
  readonly setStatus: (status: TransportStatus) => void;

  /** Updates the page context the next `hello` carries. */
  readonly setPageContext: (pageContext: PageContextV1 | undefined) => void;

  /** The JSON `hello` frame: the thread, `after` when above 0, the page context and the sign-in ticket. */
  readonly helloFrame: (ticket?: string) => string;

  /** Starts the thread over: the gate back to 0 (no `after`), and a `reset` notice. */
  readonly reset: () => void;

  /** Records a connection attempt: `failed` adds one to the run of failures (a failed open, a mint, a gap), which
   *  only a sequenced frame that moves the thread on clears; tells the listeners. */
  readonly attempt: (outcome: "opened" | "failed") => void;

  /** Delivers a refusal raised on this side (a failed write) to the listeners, never through the gate. */
  readonly refuseLocally: (code: AssistantRefusal, ref?: string) => void;

  /** Hears every notice. */
  readonly onNotice: (listener: (notice: TransportNotice) => void) => () => void;

  /** The JSON frame of an outgoing message, checked by the client schema; throws a TypeError when it fails. */
  readonly frame: (message: Exclude<AssistantClientMessage, { type: "hello" }>) => string;

  /** Parses, checks and orders one incoming frame, telling the listeners when it applies. */
  readonly receive: (data: unknown) => "applied" | "control" | "dropped" | "gap" | "skipped";

  /** Skips a frame too large to read whole, by what its first characters show (an SSE event over the cap). */
  readonly skipUnreadable: (text: string) => "dropped" | "gap" | "skipped";

  /** The SSE stream id the server's `ready` gave, sent with every write so the server can tie it to the stream. */
  streamId: string | undefined;

  /** Reads a close code: true (and closed, with its refusal) when it is a refusal that must not be retried; 4410
   *  (`replay_gone`) resets the thread and returns false, so the carrier reconnects without `after`. */
  readonly isRefusalClose: (code: number) => boolean;

  /** Hears every applied server message. */
  readonly subscribe: (listener: (message: AssistantServerMessage) => void) => () => void;

  /** Hears every status change. */
  readonly onStatus: (listener: (status: TransportStatus) => void) => () => void;

  /** Forgets every listener (on close). */
  readonly clear: () => void;
}
