/**
 * Stackra file contract:
 * Purpose: the gen mirror tests of the Cron Trigger plan: gen's `WorkerCronPlan` (what the entry embeds) and this
 *          package's `CronTriggerPlan` (what `dispatchScheduled` reads) are the same shape both ways, a plan gen builds
 *          with `cronTriggerPlanOf` is one this package takes, and gen's `WORKER_CRON_DEFAULTS` equal this package's
 *          shipped `scheduler.workers` defaults.
 * Boundary: test only. Gen cannot import this package, and this package's runtime never imports gen (the CronJob
 *           names come from support), so gen is a dev dependency here and the two copies are held equal in this test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4).
 */
import { cronTriggerPlanOf, WORKER_CRON_DEFAULTS } from "@stackra/gen";
import type { WorkerCronPlan } from "@stackra/gen";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { SCHEDULER_CONFIG_SCHEMA } from "#core/constants/scheduler-config-schema.constant";
import type { CronTriggerPlan } from "#worker/types/cron-trigger-plan.type";

describe("CronTriggerPlan and gen's WorkerCronPlan", () => {
  it("are the same shape both ways", () => {
    expectTypeOf<WorkerCronPlan>().toEqualTypeOf<CronTriggerPlan>();
  });

  it("takes a plan gen builds", () => {
    const plan: CronTriggerPlan = cronTriggerPlanOf([
      { cron: "* * * * *", runs: "schedules relay" },
      { cron: "0 9 * * *", runs: "fire:billing.invoice.send_reminders@1" },
    ]);
    expect(plan["* * * * *"]).toEqual({ tick: true, crons: false, fire: [], tasks: ["relay"] });
  });

  it("share the scheduler.workers defaults", () => {
    expect(SCHEDULER_CONFIG_SCHEMA.parse({}).workers).toEqual({ ...WORKER_CRON_DEFAULTS });
  });
});
