/**
 * Stackra file contract:
 * Purpose: `isStepAnswer(value)`, whether a remote worker's answer has the right shape: a text, and token counts that
 *          are whole numbers of zero or more.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { RemoteStepAnswer } from "#remote-step/types/remote-step-answer.type";

/** A whole count of zero or more. */
const isCount = (value: unknown): boolean => Number.isSafeInteger(value) && (value as number) >= 0;

/**
 * Whether `value` is a remote step answer.
 *
 * @example
 * if (!isStepAnswer(JSON.parse(text))) throw gatewayFailure("bad_answer");
 */
export function isStepAnswer(value: unknown): value is RemoteStepAnswer {
  if (typeof value !== "object" || value === null) return false;
  const answer = value as Record<string, unknown>;
  return (
    typeof answer["text"] === "string" &&
    isCount(answer["inputTokens"]) &&
    isCount(answer["outputTokens"])
  );
}
