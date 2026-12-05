/**
 * Stackra file contract:
 * Purpose: `AssistantChatTransport`, the `useChat` transport `toChatTransport` returns: AI SDK's `ChatTransport`, plus
 *          `onOrphan`, which tells the owner of the `Chat` that chunks arrived with no request open (a continuation
 *          after a decision, a replay after a reload, a run from another tab), so it calls `chat.resumeStream()` and
 *          the chunks reach the messages through `reconnectToStream`.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 15 and 16, amendment of 2026-12-05).
 */
import type { ChatTransport, UIMessage } from "ai";

/** The `useChat` transport over the kit client. */
export interface AssistantChatTransport extends ChatTransport<UIMessage> {
  /** Subscribes to the client (the provider calls it in an effect); returns the unsubscribe. */
  readonly attach: () => () => void;

  /** Hears each run of orphan chunks as it starts; returns the unsubscribe. */
  readonly onOrphan: (listener: () => void) => () => void;
}
