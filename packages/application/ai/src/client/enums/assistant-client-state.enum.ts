/**
 * Stackra file contract:
 * Purpose: `AssistantClientState`, the widget state the assistant client owns: idle, connecting, streaming an answer,
 *          waiting for the person's decision, offline, in error, or closed.
 * Boundary: an enum (`Enum.of`), snake_case codes (ADR 0231). The state of the widget, not of the messages: `useChat`
 *           owns the messages (ADR 0538 decision 15). The words each state shows come from i18n in phase 2; a state is
 *           never shown by colour alone.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 15); Academorix ADR 0083's seven states, taken into the kit by plan section 2.1.
 */
import { Enum } from "@stackra/contracts";

/**
 * The client's widget state.
 *
 * @example
 * if (snapshot.state === AssistantClientState.WaitingDecision) showDecisions(snapshot.decisions);
 */
export const AssistantClientState = Enum.of({
  /** Connected, no answer running: the person may send. */
  Idle: "idle",
  /** Connecting or reconnecting; a send waits for the connection. */
  Connecting: "connecting",
  /** An answer is running. */
  Streaming: "streaming",
  /** A run is parked on a decision the person must make. */
  WaitingDecision: "waiting_decision",
  /** The device is offline; nothing is sent until it is back. */
  Offline: "offline",
  /** The last turn failed or was refused; the next send starts over. */
  Error: "error",
  /** Closed for good: by the host, or by a refusal. */
  Closed: "closed",
});

/** One of the codes above. */
export type AssistantClientState = Enum.Value<typeof AssistantClientState>;
