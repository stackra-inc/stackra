/**
 * Stackra file contract:
 * Purpose: `AssistantClient`, the headless assistant: open a thread, send a turn, decide, reply to an ask, stop, read
 *          and follow the widget snapshot, hear each stream chunk with its run, and close.
 * Boundary: a type only. No React, no DOM (ADR 0538 decision 14). The client owns widget state and decisions; the
 *           messages belong to `useChat`, fed through `toChatTransport` (decision 15).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 14, 15, 18 and 23).
 */
import type { AssistantSendInput } from "#client/types/assistant-send-input.type";
import type { AssistantSnapshot } from "#client/types/assistant-snapshot.type";
import type { SendCheck } from "#client/types/send-check.type";
import type { AskReply } from "#contracts/types/ask-reply.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { DecisionAnswer } from "#contracts/wire/decision-answer.type";
import type { HistoryTurn } from "#contracts/wire/history-turn.type";
import type { UIMessageChunk } from "ai";

/** The headless assistant. */
export interface AssistantClient {
  /** Connects to a thread (`null` for a new one), with the page the person is on. */
  readonly open: (threadId: string | null, pageContext?: PageContextV1) => void;

  /** Updates the page context sent with the next `hello`. */
  readonly setPageContext: (pageContext: PageContextV1 | undefined) => void;

  /** Sends one turn when `checkSend` allows it; returns the check either way. */
  readonly send: (input: AssistantSendInput) => SendCheck;

  /** Sends a decision; false when not connected, when the token was already pressed, or when the answer is invalid. */
  readonly decide: (answer: DecisionAnswer) => boolean;

  /** Replies to an ask; false when not connected or when the reply is invalid. */
  readonly reply: (reply: AskReply) => boolean;

  /** Asks the server to stop the running answer; false when not connected. */
  readonly stop: () => boolean;

  /** The current snapshot (stable until the next event). */
  readonly getSnapshot: () => AssistantSnapshot;

  /** Hears every snapshot change; returns the unsubscribe. */
  readonly subscribe: (listener: () => void) => () => void;

  /** Hears every applied stream chunk with its run; returns the unsubscribe. */
  readonly onChunk: (listener: (chunk: UIMessageChunk, runId: string) => void) => () => void;

  /** Hears every refusal with the message it names, if any; returns the unsubscribe. */
  readonly onRefusal: (
    listener: (code: AssistantRefusal, ref: string | undefined) => void,
  ) => () => void;

  /** Hears each skipped frame (a part of the answer that could not be shown); returns the unsubscribe. */
  readonly onSkipped: (listener: (kind: "chunk" | "state" | "unknown") => void) => () => void;

  /** Hears the thread's history when the server sends it (after a reload or a reset); returns the unsubscribe. */
  readonly onHistory: (listener: (turns: readonly HistoryTurn[]) => void) => () => void;

  /** Hears each start-over of the thread (another thread opened, or `replay_gone`); returns the unsubscribe. */
  readonly onReset: (listener: () => void) => () => void;

  /** Closes the transport and forgets every listener. */
  readonly close: () => void;
}
