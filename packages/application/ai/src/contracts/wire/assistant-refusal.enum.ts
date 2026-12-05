/**
 * Stackra file contract:
 * Purpose: `AssistantRefusal`, why the server refused a client message or the whole connection: the `code` of the
 *          `refused` server message. A refusal that asking again cannot change also closes the socket with its own
 *          close code (`closeCode` in the case data, 4400 to 4499), and the client never reconnects after one.
 * Boundary: an enum (`Enum.of`) with case data, snake_case codes (ADR 0231). A code names the reason only, never the
 *           refused text or a record; the `refused` message's `ref` names the message it answers. Close codes follow HTTP status numbers plus 4000 where one fits, as Agentic's
 *           session socket does, so a log reads them without a table.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12 and 13).
 */
import { Enum } from "@stackra/contracts";

/**
 * A refusal code.
 *
 * @example
 * const { closeCode } = Enum.meta(AssistantRefusal, code); // 4401 for "unauthenticated", absent when the socket stays
 */
export const AssistantRefusal = Enum.of({
  /** No valid session: the person signs in again. Closes the socket. */
  Unauthenticated: ["unauthenticated", { closeCode: 4401 }],
  /** The session may not use this assistant or thread. Closes the socket. */
  Forbidden: ["forbidden", { closeCode: 4403 }],
  /** The thread does not exist, or belongs to someone else (both answer alike). Closes the socket. */
  ThreadNotFound: ["thread_not_found", { closeCode: 4404 }],
  /** `after` is older than what the server still stores: the client reloads the thread. Closes the socket. */
  ReplayGone: ["replay_gone", { closeCode: 4410 }],
  /** The assistant is turned off for this product, tenant or person. Closes the socket. */
  Disabled: ["disabled", { closeCode: 4423 }],
  /** The message failed the envelope schema. */
  InvalidMessage: "invalid_message",
  /** A run is already going on this thread; stop it or wait. */
  Busy: "busy",
  /** Too many messages in the rate window. */
  RateLimited: "rate_limited",
  /** The budget for the question, day or month is spent. */
  OverBudget: "over_budget",
  /** The decision's token expired before the press. */
  DecisionExpired: "decision_expired",
  /** The decision's token was already used. */
  DecisionUsed: "decision_used",
  /** The mode is not offered by the effective configuration. */
  ModeNotOffered: "mode_not_offered",
  /** A write did not reach the server (an SSE POST failed); raised by the client's transport, not sent. */
  WriteFailed: "write_failed",
});

/** One of the codes above. */
export type AssistantRefusal = Enum.Value<typeof AssistantRefusal>;
