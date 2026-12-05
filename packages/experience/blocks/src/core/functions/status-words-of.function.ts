/**
 * Stackra file contract:
 * Purpose: `statusWordsOf(state, refusal, decisions, name, t)`, the assistant's one-line state in words: a refusal's
 *          reason first, else connecting, writing, waiting for decisions, offline, error or closed; nothing while idle.
 * Boundary: pure; the web and native `AssistantStatus` both call it, so the state reads the same on both.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 13 and 15, amendment of 2026-12-05: the refusal codes).
 */
import { AssistantClientState } from "@stackra/ai/client";
import type { AssistantRefusal } from "@stackra/ai/contracts";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import type { BlocksText } from "#core/types/blocks-text.type";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/**
 * The state line's words.
 *
 * @param state - the client's state.
 * @param refusal - the last refusal, if one stands.
 * @param decisions - how many decisions wait.
 * @param name - the assistant's name.
 * @param t - the package's translator.
 * @returns the words, or `null` while idle.
 * @example
 * statusWordsOf("offline", undefined, 0, "Sage", t); // "Offline. Trying again…"
 */
export function statusWordsOf(
  state: string,
  refusal: AssistantRefusal | undefined,
  decisions: number,
  name: string,
  t: BlocksText,
): string | null {
  if (refusal !== undefined) return t(K[`refused_${refusal}`]);
  if (state === AssistantClientState.Connecting) return t(K.status_connecting);
  if (state === AssistantClientState.Streaming) return t(K.status_streaming, { name });
  if (state === AssistantClientState.WaitingDecision)
    return t(K.status_waiting_decision, { count: decisions });
  if (state === AssistantClientState.Offline) return t(K.status_offline);
  if (state === AssistantClientState.Error) return t(K.status_error);
  if (state === AssistantClientState.Closed) return t(K.status_closed);
  return null;
}
