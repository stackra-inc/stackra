/**
 * Stackra file contract:
 * Purpose: `DecisionAnswer`, the person's answer to a decision: the token, the choice (approve, change or reject) and
 *          the note, at most 2,000 characters, which a change must carry.
 * Boundary: a type only: the body of the `decide` client message, derived from it so the two cannot drift.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 23).
 */
import type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";

/** The answer to one decision. */
export type DecisionAnswer = Omit<Extract<AssistantClientMessage, { type: "decide" }>, "type">;
