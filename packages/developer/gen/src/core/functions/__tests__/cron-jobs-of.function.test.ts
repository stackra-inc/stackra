/**
 * Stackra file contract:
 * Purpose: unit tests of `cronJobsOf`: a service's cron actions (locked key, class, schedule) then the stored
 *          schedules' minute tick; nothing for a package or a service that schedules nothing.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0148 (decisions 4 and 6); STA-2933.
 */
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { cronJobsOf } from "#core/functions/cron-jobs-of.function";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";

describe("cronJobsOf", () => {
  it("lists each cron action, then the stored schedules' tick", () => {
    expect(cronJobsOf(BILLING_IR, buildManifest(BILLING_IR).manifest)).toEqual([
      {
        subject: "billing.invoice.send_reminders@1",
        key: "billing.invoice.send_reminders@1",
        class: "SendRemindersAction",
        schedule: "0 9 * * *",
      },
      { subject: "scheduler-schedules", schedule: "* * * * *" },
    ]);
  });

  it("lists nothing for a package or a service that schedules nothing", () => {
    expect(cronJobsOf(LOYALTY_KIT_IR, buildManifest(LOYALTY_KIT_IR).manifest)).toEqual([]);
    expect(cronJobsOf(COMMERCE_IR, buildManifest(COMMERCE_IR).manifest)).toEqual([]);
  });
});
