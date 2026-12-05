/**
 * Stackra file contract:
 * Purpose: `generatedText(text, inputTokens, outputTokens)`, a model call's settled answer of one text part with its
 *          usage, in the shape `doGenerate` answers.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { V4GenerateResult } from "#core/types/v4-generate-result.type";

/**
 * A text answer.
 *
 * @example
 * return generatedText("Hello", 12, 3);
 */
export function generatedText(
  text: string,
  inputTokens: number | undefined,
  outputTokens: number | undefined,
): V4GenerateResult {
  return {
    content: [{ type: "text", text }],
    finishReason: { unified: "stop", raw: undefined },
    usage: {
      inputTokens: {
        total: inputTokens,
        noCache: inputTokens,
        cacheRead: undefined,
        cacheWrite: undefined,
      },
      outputTokens: { total: outputTokens, text: outputTokens, reasoning: undefined },
    },
    warnings: [],
  };
}
