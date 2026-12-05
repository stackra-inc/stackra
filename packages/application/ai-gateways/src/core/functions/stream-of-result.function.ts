/**
 * Stackra file contract:
 * Purpose: `streamOfResult(result)`, a settled answer as a model stream: `stream-start`, its text as one text part,
 *          then `finish` with its reason and usage, the shape `doStream` answers.
 * Boundary: pure; for gateways whose wire settles an answer at once (the mock, the remote step).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */
import type { V4GenerateResult } from "#core/types/v4-generate-result.type";
import type { V4StreamResult } from "#core/types/v4-stream-result.type";

/**
 * The stream of a settled answer.
 *
 * @example
 * doStream: async (options) => streamOfResult(await doGenerate(options)),
 */
export function streamOfResult(result: V4GenerateResult): V4StreamResult {
  const text = result.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
  const parts = [
    { type: "stream-start" as const, warnings: [] },
    ...(text === ""
      ? []
      : [
          { type: "text-start" as const, id: "t0" },
          { type: "text-delta" as const, id: "t0", delta: text },
          { type: "text-end" as const, id: "t0" },
        ]),
    { type: "finish" as const, finishReason: result.finishReason, usage: result.usage },
  ];
  return {
    stream: new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(part);
        controller.close();
      },
    }),
  } as V4StreamResult;
}
