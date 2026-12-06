/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry of @stackra/scheduler: `dispatchScheduled` and the two
 *          refusals it reports are its only values; the plan, controller and task are types.
 * Boundary: test only; imports the stand-in barrel through its `#worker` alias. The entry reads no binding, so it loads
 *           in Node as it is.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0294 (decision 15);
 *                     ADR 0542.
 */
import { describe, expect, it } from "@stackra/testing";

import * as worker from "#worker/index";

describe("@stackra/scheduler/worker", () => {
  it("exports exactly the dispatch and its refusals", () => {
    expect(Object.keys(worker).sort()).toEqual([
      "CronTriggerTaskMissingError",
      "CronTriggerUnplannedError",
      "dispatchScheduled",
    ]);
  });
});
