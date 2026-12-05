/**
 * Stackra file contract:
 * Purpose: `historyOf(messages, limit)`, the `history` turns of a thread built from its stored conversation: each user
 *          message and each assistant message with text becomes one turn with its text, the last `limit` kept, so a
 *          reload, a thread switch or a 4410 rebuilds the real conversation (ADR 0538's amendment).
 * Boundary: pure. Reads the AI SDK `ModelMessage`s `ConversationStore.messages` returns; tool calls, tool results and
 *           reasoning are not turns. Text is cut to `maxText` (the wire's bound by default), never refused; the
 *           caller keeps `limit` within the wire's `historyTurns`, and an export passes no limit at all. Turn ids are the message's place
 *           in the conversation (`m<index>`), stable for one conversation. Answer blocks are not stored in the
 *           conversation, so a history turn carries none.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 11 details, amendment of 2026-12-05); ADR 0100 (decision 9).
 */
import type { ModelMessage } from "ai";

import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import type { HistoryTurn } from "#contracts/wire/history-turn.type";

/** The text of one message's content: a string, or its text parts joined. */
function textOf(content: ModelMessage["content"]): string {
  if (typeof content === "string") return content;
  return content
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("")
    .trim();
}

/**
 * The thread's turns, oldest first, at most `limit`.
 *
 * @example
 * const turns = historyOf(await conversations.messages(threadId), config.server.memory.threads.historyTurns);
 */
export function historyOf(
  messages: readonly ModelMessage[],
  limit: number,
  strip: (text: string) => string = (text) => text,
  maxText: number = ASSISTANT_WIRE_LIMITS.textLength,
): HistoryTurn[] {
  const turns: HistoryTurn[] = [];
  for (const [index, message] of messages.entries()) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const raw = textOf(message.content);
    const whole = message.role === "user" ? strip(raw) : raw;
    const text = whole.length > maxText ? whole.slice(0, maxText) : whole;
    if (text === "") continue;
    turns.push({ id: `m${index}`, role: message.role, text });
  }
  const kept = Math.max(limit, 0);
  return kept === 0 ? [] : Number.isFinite(kept) ? turns.slice(-kept) : turns;
}
