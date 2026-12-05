/**
 * Stackra file contract:
 * Purpose: `AssistantAskProps`, the props of the native `AssistantAsk` in `assistant-ask.tsx`.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decisions 11 and 18).
 */
import type { AskPart, AskReply } from "@stackra/ai/contracts";

/** Props of the native `AssistantAsk`. */
export interface AssistantAskProps {
  /** The checked `data-ask` part. */
  readonly ask: AskPart;
  /** Sends the reply; true when it was sent, false when the client refused it (the card stays open). */
  readonly onReply: (reply: AskReply) => boolean;
}
