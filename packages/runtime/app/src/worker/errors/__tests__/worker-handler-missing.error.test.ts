/**
 * Stackra file contract:
 * Purpose: unit tests of `WorkerHandlerMissingError`: a plain error, not a refusal, naming the handler map and the queue
 *          or cron expression, with a message that says what happens to the batch or the firing.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0542 (decision 4).
 */
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { WorkerHandlerMissingError } from "#worker/errors/worker-handler-missing.error";

describe("WorkerHandlerMissingError", () => {
  it("names a queue and says its batch is retried", () => {
    const error = new WorkerHandlerMissingError("queue", "orders-paid");
    expect(isRefusal(error)).toBe(false);
    expect(error.name).toBe("WorkerHandlerMissingError");
    expect(error.handler).toBe("queue");
    expect(error.subject).toBe("orders-paid");
    expect(error.message).toContain("retried");
  });

  it("names a cron expression and says the firing is dropped", () => {
    const error = new WorkerHandlerMissingError("cron", "*/5 * * * *");
    expect(error.handler).toBe("cron");
    expect(error.message).toContain("*/5 * * * *");
    expect(error.message).toContain("dropped");
  });
});
