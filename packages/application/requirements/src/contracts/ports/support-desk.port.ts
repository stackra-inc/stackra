/**
 * Stackra file contract:
 * Purpose: `SupportDesk`, the port the Requirements Center opens a support conversation through, tied to one
 *          requirement of one scope.
 * Boundary: a port. The shipped driver (`EventSupportDeskDriver`) mints a conversation id and records the
 *           `requirements.support.requested` integration event, which the host's support desk (or Notify, for the
 *           staff inbox) consumes from the outbox; a host with its own desk binds a driver over it.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("each requirement can open a support conversation tied to it").
 */
import { Port } from "@stackra/contracts";

import type { SupportConversation } from "#contracts/types/support-conversation.type";
import type { SupportRequest } from "#contracts/types/support-request.type";

/**
 * Opens or continues a conversation.
 *
 * @example
 * export class HelpdeskSupportDeskDriver extends Driver(SupportDesk) {
 *   async open(request: SupportRequest): Promise<SupportConversation> { … }
 * }
 */
export abstract class SupportDesk extends Port {
  /** Type-only port key. */
  declare readonly "~key": "requirements.SupportDesk";

  /** Opens a conversation for the request; `existing` is the id the progress already holds, for the desk to reuse. */
  abstract open(request: SupportRequest, existing: string | null): Promise<SupportConversation>;
}
