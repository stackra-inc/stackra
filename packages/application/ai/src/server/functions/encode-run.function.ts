/**
 * Stackra file contract:
 * Purpose: `encodeRun(stream, steps, publish)`, the envelope encoder: it reads a run's UI message stream (the
 *          `uiStream` of `AgentRuntime.stream`, or the chunks of a resumed run), passes each chunk through the run's
 *          steps in order, refuses whatever the wire contract would refuse, and publishes the rest, one after another,
 *          so each becomes the thread's next `chunk` message with its `seq`.
 * Boundary: no `seq` is made here: `publish` stores first (the `ThreadStore` numbers it) and broadcasts after. A chunk
 *           the wire schema refuses is dropped and counted, never sent: the client would skip it and show an error.
 *           A stream that fails part way stops reading; what was published stays published.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 11, 12 and 28).
 */
import type { UIMessageChunk } from "ai";

import { ASSISTANT_CHUNK_SCHEMA } from "#contracts/wire/assistant-chunk-schema.constant";
import type { ChunkStep } from "#server/types/chunk-step.type";
import type { RunEncoding } from "#server/types/run-encoding.type";

/** `chunks` through `steps[from..]`, in order. */
async function through(
  chunks: readonly UIMessageChunk[],
  steps: readonly ChunkStep[],
  from: number,
): Promise<UIMessageChunk[]> {
  let current = [...chunks];
  for (const step of steps.slice(from)) {
    const next: UIMessageChunk[] = [];
    for (const chunk of current) next.push(...(await step.transform(chunk)));
    current = next;
  }
  return current;
}

/**
 * Encodes one run.
 *
 * @example
 * await encodeRun(stream.uiStream, steps, (chunk) => hub.publish(threadId, { type: "chunk", runId, chunk }));
 */
export async function encodeRun(
  stream: ReadableStream<UIMessageChunk> | Iterable<UIMessageChunk>,
  steps: readonly ChunkStep[],
  publish: (chunk: UIMessageChunk) => Promise<unknown>,
): Promise<RunEncoding> {
  let published = 0;
  let dropped = 0;
  const send = async (chunks: readonly UIMessageChunk[]): Promise<void> => {
    for (const chunk of chunks) {
      if (!ASSISTANT_CHUNK_SCHEMA.safeParse(chunk).success) {
        dropped += 1;
        continue;
      }
      await publish(chunk);
      published += 1;
    }
  };
  if (Symbol.iterator in stream) {
    for (const chunk of stream) await send(await through([chunk], steps, 0));
  } else {
    const reader = stream.getReader();
    try {
      for (let next = await reader.read(); !next.done; next = await reader.read())
        await send(await through([next.value], steps, 0));
    } catch {
      // A failed or aborted stream ends the encoding; the run's state message says how it ended.
    } finally {
      reader.releaseLock();
    }
  }
  // Each step's closing chunks go through the steps after it.
  for (const [index, step] of steps.entries())
    if (step.flush !== undefined) await send(await through(await step.flush(), steps, index + 1));
  return { published, dropped };
}
