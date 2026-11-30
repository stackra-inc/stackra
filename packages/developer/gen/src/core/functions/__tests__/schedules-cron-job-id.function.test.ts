/**
 * Stackra file contract:
 * Purpose: unit tests of `schedulesCronJobId`: the member key in kebab case before `-scheduler-schedules`, a valid
 *          Encore CronJob id, different for two members of one app.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0148 (decision 6); STA-2932.
 */
import { describe, expect, it } from "@stackra/testing";

import { schedulesCronJobId } from "#core/functions/schedules-cron-job-id.function";

describe("schedulesCronJobId", () => {
  it("names the minute tick after the member, so two members of one Encore app never share it", () => {
    expect(schedulesCronJobId("shop")).toBe("shop-scheduler-schedules");
    expect(schedulesCronJobId("loyalty_kit")).toBe("loyalty-kit-scheduler-schedules");
    expect(schedulesCronJobId("shop")).not.toBe(schedulesCronJobId("catalogue"));
    expect(schedulesCronJobId("loyalty_kit")).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
});
