/**
 * Stackra file contract:
 * Purpose: unit tests of `memberCronJobId`: the member key in kebab case before the key's `cronJobId`, a valid Encore
 *          CronJob id, different for two members of one app that run the same cron action.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0148 (decision 6); ADR 0091 (amendment of 2026-11-30, rule 6);
 *                     STA-2932.
 */
import { describe, expect, it } from "@stackra/testing";

import { memberCronJobId } from "#core/functions/member-cron-job-id.function";

describe("memberCronJobId", () => {
  it("names a cron action's CronJob after the member, so two members hosting one package never share it", () => {
    const key = "data_maintenance.outbox.prune@1";
    expect(memberCronJobId("billing", key)).toBe("billing-data-maintenance-outbox-prune-1");
    expect(memberCronJobId("loyalty_kit", key)).toBe("loyalty-kit-data-maintenance-outbox-prune-1");
    expect(memberCronJobId("billing", key)).not.toBe(memberCronJobId("catalogue", key));
    expect(memberCronJobId("loyalty_kit", key)).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
});
