/**
 * Stackra file contract:
 * Purpose: `askReplyOf(ask, answers)`, the reply to an ask from what the person filled in a `QuestionnaireCard`: the
 *          chosen values, the typed text, or a skip when nothing was filled.
 * Boundary: pure; the web and native `AssistantAsk` both call it. Blank entries are dropped, so whitespace never
 *           reaches the model as an answer.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11 and 18: the reply to an ask).
 */
import { AskMode } from "@stackra/ai/contracts";
import type { AskPart, AskReply } from "@stackra/ai/contracts";

import { ASK_ANSWER_ID } from "#core/constants/ask-answer-id.constant";

/**
 * The reply for an ask.
 *
 * @param ask - the checked `data-ask` part.
 * @param answers - the questionnaire's answers by question id.
 * @returns the `reply` client message's body.
 * @example
 * askReplyOf(ask, { answer: ["  "] }); // { askId: "a1", skip: true }
 */
export function askReplyOf(
  ask: AskPart,
  answers: Readonly<Record<string, string | readonly string[] | undefined>>,
): AskReply {
  const value = answers[ASK_ANSWER_ID];
  const values = value === undefined ? [] : typeof value === "string" ? [value] : [...value];
  const filled = values.filter((entry) => entry.trim() !== "");
  if (filled.length === 0) return { askId: ask.askId, skip: true };
  if (ask.mode === AskMode.Text) return { askId: ask.askId, text: filled.join("\n") };
  return { askId: ask.askId, values: filled };
}
