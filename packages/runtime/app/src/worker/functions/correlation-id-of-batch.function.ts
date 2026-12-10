/**
 * Stackra file contract:
 * Purpose: `correlationIdOfBatch(batch)`, the correlation id a Worker queue invocation runs under: the one id every
 *          message of the batch carries from the request that produced it (an integration event's
 *          `meta.correlationId`, a queued job's `causedBy`, the call id that queued it, which is that request's
 *          correlation id, or the `correlationId` a broker message carries at the top), read with the one reader of a
 *          message's trace context (`messageTraceOf`), or `undefined` when a message carries none or two messages
 *          carry different ids, and the invocation mints its own.
 * Boundary: pure; reads the message bodies only, as structural data, and takes an id only when it is a plain id (word
 *           characters, `.`, `:`, `-`, 1 to 128), so nothing a producer put in a body is echoed as it came. Each event
 *           message also runs under its own id and trace inside the batch consumer (`continueMessageTrace`, STA-3951).
 * Runtime: worker
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id); ADR 0141 (decision 2: the envelope's
 *                     correlation); ADR 0542 (decision 1); STA-3949; ADR 0147 (amendment of 2026-12-09 (b)); STA-3951.
 */
import { messageTraceOf } from "@stackra/contracts";

import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";

/**
 * The one correlation id `batch`'s messages share, or `undefined`.
 *
 * @example
 * const correlationId = correlationIdOfBatch(batch) ?? mintPublicId("req");
 */
export function correlationIdOfBatch(batch: WorkerMessageBatch): string | undefined {
  let shared: string | undefined;
  for (const message of batch.messages) {
    const id = messageTraceOf(message.body).correlationId;
    if (id === undefined || (shared !== undefined && id !== shared)) return undefined;
    shared = id;
  }
  return shared;
}
