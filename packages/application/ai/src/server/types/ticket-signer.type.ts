/**
 * Stackra file contract:
 * Purpose: `TicketSigner`, what `createTicketSigner` returns: `mint` a ticket for a caller and one thread, `redeem` it
 *          once.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (the sign-in ticket, amendment of 2026-12-05).
 */
import type { AssistantCaller } from "#server/types/assistant-caller.type";

/** Mints and redeems tickets. */
export interface TicketSigner {
  /** A ticket for `caller` and `threadId`, valid 60 seconds and once. */
  readonly mint: (caller: AssistantCaller, threadId: string | null) => Promise<string>;

  /** The caller of a valid, unused, unexpired ticket for `threadId`; `undefined` otherwise. */
  readonly redeem: (
    ticket: string,
    threadId: string | null,
  ) => Promise<AssistantCaller | undefined>;
}
