/**
 * Stackra file contract:
 * Purpose: `UseAssistantResult`, what `useAssistant` returns: `useChat`'s messages, status and error; the client's
 *          widget state, decisions and last refusal; and send, stop, regenerate, decide and reply.
 * Boundary: a type only. `messages` and `status` are `useChat`'s; `state` and `decisions` are the client's (ADR 0538
 *           decision 15: one owner per piece of state).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 14, 15, 18 and 23).
 */
import type { UIMessage } from "ai";

import type { AssistantClientState } from "#client/enums/assistant-client-state.enum";
import type { AssistantSendInput } from "#client/types/assistant-send-input.type";
import type { SendCheck } from "#client/types/send-check.type";
import type { AskReply } from "#contracts/types/ask-reply.type";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
import type { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import type { DecisionAnswer } from "#contracts/wire/decision-answer.type";
import type { DecisionRequest } from "#contracts/wire/decision-request.type";

/** The assistant, for a component. */
export interface UseAssistantResult {
  /** The thread's messages (`useChat`). */
  readonly messages: readonly UIMessage[];

  /** `useChat`'s status: ready, submitted, streaming or error. */
  readonly status: "ready" | "submitted" | "streaming" | "error";

  /** `useChat`'s last error, if any. */
  readonly error: Error | undefined;

  /** The client's widget state. */
  readonly state: AssistantClientState;

  /** The decisions waiting for the person. */
  readonly decisions: readonly DecisionRequest[];

  /** The last refusal, until the next send. */
  readonly refusal: AssistantRefusal | undefined;

  /** The page context the page published. */
  readonly pageContext: PageContextV1 | undefined;

  /** Sends a turn when the send rule allows it; returns the check. */
  readonly send: (input: AssistantSendInput) => SendCheck;

  /** Stops the running answer. */
  readonly stop: () => void;

  /** Asks again for the last answer (a new send; it never repeats a write, which needs its own decision). */
  readonly regenerate: () => void;

  /** Answers a decision. */
  readonly decide: (answer: DecisionAnswer) => boolean;

  /** Replies to an ask. */
  readonly reply: (reply: AskReply) => boolean;
}
