/**
 * Stackra file contract:
 * Purpose: unit tests of `CronTriggerTaskMissingError`: an `Internal` refusal that is not retried, with code
 *          `cron_trigger_task_missing` and the expression and task name as its details.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0140; ADR 0542 (decision 4).
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { CronTriggerTaskMissingError } from "#worker/errors/cron-trigger-task-missing.error";

describe("CronTriggerTaskMissingError", () => {
  it("is an Internal refusal, not retried, with code cron_trigger_task_missing, the expression and the task", () => {
    const refused = CronTriggerTaskMissingError.create({ cron: "* * * * *", task: "relay" });
    expect(isRefusal(refused, CronTriggerTaskMissingError)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.Internal);
    expect(refused.retryable).toBe(false);
    expect(refused.code).toBe("cron_trigger_task_missing");
    expect(refused.details).toEqual({ cron: "* * * * *", task: "relay" });
  });
});
