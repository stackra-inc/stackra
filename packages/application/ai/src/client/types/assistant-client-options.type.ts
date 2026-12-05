/**
 * Stackra file contract:
 * Purpose: `AssistantClientOptions`, what `createAssistantClient` takes: the transport and the composer's longest
 *          message.
 * Boundary: a type only. The rest of the public configuration is read by the widget (phase 2), not the client.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 13 and 15).
 */
import type { AssistantTransport } from "#client/types/assistant-transport.type";

/** How to build an assistant client. */
export interface AssistantClientOptions {
  /** The transport (socket, SSE, fallback or mock). */
  readonly transport: AssistantTransport;

  /** The longest message the composer allows; 2,000 when absent (the ask-mode length of plan section 6). */
  readonly maxLength?: number | undefined;
}
