/**
 * Stackra file contract:
 * Purpose: `AssistantAskProps`, the props of `AssistantAsk` in `assistant-ask.tsx`.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 10, 11 and 18).
 */
import type { AskPart, AskReply } from "@stackra/ai/contracts";

/** Props of `AssistantAsk`. */
export interface AssistantAskProps {
  /** The question the assistant asked (`data-ask`). */
  readonly ask: AskPart;
  /** Sends the person's reply; returns false when it could not be sent. */
  readonly onReply: (reply: AskReply) => boolean;
}
