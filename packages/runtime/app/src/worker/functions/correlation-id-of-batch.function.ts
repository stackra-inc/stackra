/**
 * Stackra file contract:
 * Purpose: `correlationIdOfBatch(batch)`, the correlation id a Worker queue invocation runs under: the one id every
 *          message of the batch carries from the request that produced it (an integration event's
 *          `meta.correlationId`, a queued job's `causedBy`, the call id that queued it, which is that request's
 *          correlation id), or `undefined` when a message carries none or two messages carry different ids, and the
 *          invocation mints its own.
 * Boundary: pure; reads the message bodies only, as structural data, and takes an id only when it is a plain id (word
 *           characters, `.`, `:`, `-`, 1 to 128), so nothing a producer put in a body is echoed as it came. Each event
 *           message also runs under its own envelope's id inside the inbox (`InboxService.receive`); the trace context
 *           of an async hop is STA-3951's, not this function's.
 * Runtime: worker
 * Governing contract: ADR 0147 (amendment of 2026-12-09: one correlation id); ADR 0141 (decision 2: the envelope's
 *                     correlation); ADR 0542 (decision 1); STA-3949.
 */
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";

/** An id safe to carry: word characters, dots, colons and dashes, 1 to 128 of them. */
const PLAIN_ID = /^[\w.:-]{1,128}$/;

/** The record at `key` of `value`, when it is one. */
function recordAt(value: unknown, key: string): Record<string, unknown> | undefined {
  const field = (value as Record<string, unknown> | null | undefined)?.[key];
  return typeof field === "object" && field !== null
    ? (field as Record<string, unknown>)
    : undefined;
}

/** The correlation id one message body carries: an event message's, an envelope's or a job's. */
function correlationOf(body: unknown): string | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const candidates = [
    recordAt(recordAt(body, "body"), "meta")?.["correlationId"],
    recordAt(body, "meta")?.["correlationId"],
    (body as Record<string, unknown>)["causedBy"],
  ];
  return candidates.find(
    (candidate): candidate is string => typeof candidate === "string" && PLAIN_ID.test(candidate),
  );
}

/**
 * The one correlation id `batch`'s messages share, or `undefined`.
 *
 * @example
 * const correlationId = correlationIdOfBatch(batch) ?? mintPublicId("req");
 */
export function correlationIdOfBatch(batch: WorkerMessageBatch): string | undefined {
  let shared: string | undefined;
  for (const message of batch.messages) {
    const id = correlationOf(message.body);
    if (id === undefined || (shared !== undefined && id !== shared)) return undefined;
    shared = id;
  }
  return shared;
}
