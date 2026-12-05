/**
 * Stackra file contract:
 * Purpose: the `HandoffTarget` port: where the assistant server hands a thread to a human (a support queue, a channel,
 *          the product's own inbox) when the person's topic is one the configuration hands off.
 * Boundary: an abstract class that is its own token, keyed `ai.HandoffTarget`. One of the four ports ADR 0538 decision
 *           28 adds; the product's support module binds it. With none bound the server answers that no hand-off is
 *           available, never pretends one happened.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28).
 */
import { Port } from "@stackra/contracts";

import type { HandoffRequest } from "#contracts/types/handoff-request.type";

/**
 * Hands threads to humans.
 *
 * @example
 * const { accepted } = await handoff.handoff({ threadId, principalId, reason: "billing_dispute" });
 */
export abstract class HandoffTarget extends Port {
  /** Type-only port key, so `DriverName<HandoffTarget>` narrows to this port's drivers. */
  declare readonly "~key": "ai.HandoffTarget";

  /** Hands the thread over; `accepted` is false when no human can take it now. */
  abstract handoff(request: HandoffRequest): Promise<{ readonly accepted: boolean }>;
}
