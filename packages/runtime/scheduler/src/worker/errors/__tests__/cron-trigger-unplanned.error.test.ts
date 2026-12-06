/**
 * Stackra file contract:
 * Purpose: unit tests of `CronTriggerUnplannedError`: an `Internal` refusal that is not retried, with code
 *          `cron_trigger_unplanned` and the fired expression as its one detail.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0140; ADR 0542 (decision 4).
 */
import { ErrorKind, isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";

import { CronTriggerUnplannedError } from "#worker/errors/cron-trigger-unplanned.error";

describe("CronTriggerUnplannedError", () => {
  it("is an Internal refusal, not retried, with code cron_trigger_unplanned and the expression", () => {
    const refused = CronTriggerUnplannedError.create({ cron: "0 3 * * *" });
    expect(isRefusal(refused, CronTriggerUnplannedError)).toBe(true);
    expect(refused.kind).toBe(ErrorKind.Internal);
    expect(refused.retryable).toBe(false);
    expect(refused.code).toBe("cron_trigger_unplanned");
    expect(refused.details).toEqual({ cron: "0 3 * * *" });
  });
});
