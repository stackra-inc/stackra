/**
 * Stackra file contract:
 * Purpose: `replyChunks(runId, text)`, the UI message chunks of an answer that did not stream (a resumed run's settled
 *          reply, a fixed answer): `start` with the run as message id, the text as one text part when there is any,
 *          then `finish`.
 * Boundary: pure. The text is the settled, guarded answer `AgentRuntime` stored; nothing else is added.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10 and 28).
 */
import type { UIMessageChunk } from "ai";

/**
 * The chunks of a settled answer.
 *
 * @example
 * await encodeRun(replyChunks(reply.runId, reply.text), steps, publish);
 */
export function replyChunks(runId: string, text: string): UIMessageChunk[] {
  const id = `${runId}-text`;
  return [
    { type: "start", messageId: runId },
    ...(text === ""
      ? []
      : ([
          { type: "text-start", id },
          { type: "text-delta", id, delta: text },
          { type: "text-end", id },
        ] as const)),
    { type: "finish" },
  ];
}
