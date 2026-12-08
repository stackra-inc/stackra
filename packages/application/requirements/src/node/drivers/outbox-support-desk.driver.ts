/**
 * Stackra file contract:
 * Purpose: `OutboxSupportDeskDriver`, the shipped driver of `SupportDesk`: the conversation is the
 *          `requirements.requirement.support_requested` integration event the action records, which the host's
 *          support desk or the staff inbox consumes from the outbox; this driver only names the conversation.
 * Boundary: mints a conversation id (`rsc_` plus a random UUID) for a first request and reuses `existing` for the next,
 *           so one requirement keeps one conversation. No network call. A host with its own desk replaces it with
 *           `@Replaces(SupportDesk)` and returns the desk's id and page.
 * Runtime: node
 * Governing contract: STA-3735 ("each requirement can open a support conversation tied to it").
 */
import { Driver } from "@stackra/container";

import { SupportDesk } from "#contracts/ports/support-desk.port";
import type { SupportConversation } from "#contracts/types/support-conversation.type";
import type { SupportRequest } from "#contracts/types/support-request.type";

/**
 * One conversation per requirement and scope.
 *
 * @example
 * const { conversationId } = await desk.open(request, state.supportConversationId);
 */
export class OutboxSupportDeskDriver extends Driver(SupportDesk) {
  /** Reuses `existing`, else mints a new id; the event carries the request itself. */
  async open(_request: SupportRequest, existing: string | null): Promise<SupportConversation> {
    return { conversationId: existing ?? `rsc_${crypto.randomUUID()}`, url: null };
  }
}
