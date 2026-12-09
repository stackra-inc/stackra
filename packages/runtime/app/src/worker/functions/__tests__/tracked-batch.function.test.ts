/**
 * Stackra file contract:
 * Purpose: unit tests of `trackedBatch`: after a failure each message the handler left is retried for a retryable or
 *          unknown error and acknowledged for a refusal that is not retryable; a message the handler acked or retried,
 *          and every message after its `ackAll` or `retryAll`, is never settled again (STA-3965).
 * Boundary: test only; messages whose `ack` and `retry` are spies.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0148 (2026-12-09 amendment).
 */
import { ErrorKind, Refusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { trackedBatch } from "#worker/functions/tracked-batch.function";
import type { WorkerMessageBatch } from "#worker/types/worker-message-batch.type";

/** A refusal no retry changes. */
class NoteGoneError extends Refusal({
  kind: ErrorKind.Conflict,
  retryable: false,
}) {}

/** A refusal a retry may change. */
class StoreBusyError extends Refusal({
  kind: ErrorKind.Unavailable,
  retryable: true,
}) {}

/** A batch of `count` messages whose acks and retries are spies. */
function batchOf(count: number) {
  const messages = Array.from({ length: count }, (_, index) => ({
    id: `msg_${index + 1}`,
    timestamp: new Date(0),
    body: { index },
    attempts: 1,
    ack: vi.fn(),
    retry: vi.fn(),
  }));
  return {
    queue: "notes",
    messages,
    ackAll: vi.fn(),
    retryAll: vi.fn(),
  } satisfies WorkerMessageBatch;
}

describe(trackedBatch, () => {
  it("retries every message left after an unknown or a retryable error", () => {
    for (const error of [new Error("store down"), StoreBusyError.create()]) {
      const batch = batchOf(2);
      trackedBatch(batch).settleFailed(error);
      for (const message of batch.messages) {
        expect(message.retry).toHaveBeenCalledOnce();
        expect(message.ack).not.toHaveBeenCalled();
      }
    }
  });

  it("acknowledges every message left after a refusal that is not retryable", () => {
    const batch = batchOf(2);
    trackedBatch(batch).settleFailed(NoteGoneError.create());
    for (const message of batch.messages) {
      expect(message.ack).toHaveBeenCalledOnce();
      expect(message.retry).not.toHaveBeenCalled();
    }
  });

  it("never settles again what the handler settled, and hands it the messages' fields", () => {
    const batch = batchOf(3);
    const tracked = trackedBatch(batch);
    expect(tracked.batch.messages.map((message) => message.body)).toEqual([
      { index: 0 },
      { index: 1 },
      { index: 2 },
    ]);
    tracked.batch.messages[0]?.ack();
    tracked.batch.messages[1]?.retry({ delaySeconds: 5 });
    tracked.settleFailed(new Error("third failed"));
    expect(batch.messages[0]?.ack).toHaveBeenCalledOnce();
    expect(batch.messages[0]?.retry).not.toHaveBeenCalled();
    expect(batch.messages[1]?.retry).toHaveBeenCalledExactlyOnceWith({ delaySeconds: 5 });
    expect(batch.messages[2]?.retry).toHaveBeenCalledOnce();
  });

  it("settles nothing after the handler's ackAll or retryAll", () => {
    const acked = batchOf(2);
    const tracking = trackedBatch(acked);
    tracking.batch.ackAll();
    tracking.settleFailed(new Error("late"));
    expect(acked.ackAll).toHaveBeenCalledOnce();
    for (const message of acked.messages) expect(message.retry).not.toHaveBeenCalled();
    const retried = batchOf(1);
    const again = trackedBatch(retried);
    again.batch.retryAll({ delaySeconds: 3 });
    again.settleFailed(NoteGoneError.create());
    expect(retried.retryAll).toHaveBeenCalledExactlyOnceWith({ delaySeconds: 3 });
    expect(retried.messages[0]?.ack).not.toHaveBeenCalled();
  });
});
