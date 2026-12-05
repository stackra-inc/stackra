/**
 * Stackra file contract:
 * Purpose: `finishReasonOf(raw)`, an OpenAI-compatible `finish_reason` as the AI SDK's v4 finish reason: `stop`,
 *          `length`, `content_filter` and `tool_calls` map one to one, an absent reason is `stop`, any other is
 *          `other`, and the raw value is kept.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { V4GenerateResult } from "#core/types/v4-generate-result.type";

/** The OpenAI-compatible reasons, to the v4 ones. */
const REASONS: Readonly<Record<string, V4GenerateResult["finishReason"]["unified"]>> = {
  stop: "stop",
  length: "length",
  content_filter: "content-filter",
  tool_calls: "tool-calls",
};

/**
 * The v4 finish reason of `raw`.
 *
 * @example
 * finishReasonOf("length"); // { unified: "length", raw: "length" }
 */
export function finishReasonOf(raw: string | null | undefined): V4GenerateResult["finishReason"] {
  if (raw === null || raw === undefined) return { unified: "stop", raw: undefined };
  return { unified: REASONS[raw] ?? "other", raw };
}
