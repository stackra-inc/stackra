/**
 * Stackra file contract:
 * Purpose: `AssistantEnvelope`, the server messages that carry a thread `seq` (`chunk` and `state`): the ones a
 *          thread stores, replays after `hello { threadId, after }` and the client orders by `seq`.
 * Boundary: a type only, derived from `AssistantServerMessage`. `refused` and `pong` are outside it: they carry no
 *           `seq` and are never replayed (ADR 0538 decision 12).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 12).
 */
import type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";

/** A sequenced server message. */
export type AssistantEnvelope = Extract<AssistantServerMessage, { readonly seq: number }>;
