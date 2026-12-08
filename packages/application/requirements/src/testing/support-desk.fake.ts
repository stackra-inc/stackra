/**
 * Stackra file contract:
 * Purpose: `SupportDeskFake`, a `SupportDesk` for tests: it records every request and answers numbered conversation
 *          ids, reusing `existing`.
 * Boundary: testing only (the `./testing` entry).
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (tests); STA-3735.
 */
import { Driver } from "@stackra/container";

import { SupportDesk } from "#contracts/ports/support-desk.port";
import type { SupportConversation } from "#contracts/types/support-conversation.type";
import type { SupportRequest } from "#contracts/types/support-request.type";

/**
 * Read `requests` after the call.
 *
 * @example
 * const desk = new SupportDeskFake();
 * await desk.open(request, null); // { conversationId: "conv_1", url: "https://support.example/conv_1" }
 */
export class SupportDeskFake extends Driver(SupportDesk) {
  /** Every request, in order. */
  readonly requests: SupportRequest[] = [];

  /** Records the request; reuses `existing`, else numbers a new conversation. */
  async open(request: SupportRequest, existing: string | null): Promise<SupportConversation> {
    this.requests.push(request);
    const conversationId = existing ?? `conv_${this.requests.length}`;
    return { conversationId, url: `https://support.example/${conversationId}` };
  }
}
