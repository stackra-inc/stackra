/**
 * Stackra file contract:
 * Purpose: unit tests of `workerCronsOf` and the plan behind it (`planWorkerCrons`): nothing without a Workers target;
 *          `tick` mode writes one `tickCron` trigger that ticks, with `relay` and `workflows` when the service runs
 *          the outbox and the workflow engine; `triggers` mode gives each UTC action expression one trigger (identical
 *          expressions grouped, an action at `tickCron` sharing the minute row, the day of the week written by name for
 *          Cloudflare) and keeps the minute trigger for the stored schedules, ticking the cron actions too when one is
 *          zoned or restricts both day fields; the minute expression is written by name too, and a cap above 250 or a
 *          minute expression no trigger can say is refused; past `maxTriggers` it falls back to the
 *          `tick` trigger; Runway's `config.scheduler.workers` wins over the IR's mode and the defaults, and a service
 *          with tasks only still gets its minute trigger.
 * Boundary: test only; the IR is the billing fixture with its packages, Workers target and Runway config replaced, and
 *           the manifest holds only the actions the rows read.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { planWorkerCrons } from "#core/functions/plan-worker-crons.function";
import { workerCronsOf } from "#core/functions/worker-crons-of.function";
import type { MemberIR } from "#core/types/member-ir.type";
import type { WorkerTargetIR } from "#core/types/worker-target-ir.type";

/** A Workers target in staging and production, in `cronMode`. */
const target = (cronMode: WorkerTargetIR["cronMode"]): WorkerTargetIR => ({
  environments: ["staging", "production"],
  cronMode,
  secretsStore: {},
  version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
  probes: { health: "/healthz", ready: "/readyz" },
});

/** The billing service on Workers, running `packages`, with `workers` as Runway's scheduler block per environment. */
function irOf(
  cronMode: WorkerTargetIR["cronMode"] | undefined,
  packages: readonly string[] = ["@stackra/scheduler"],
  workers?: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): MemberIR {
  return {
    ...BILLING_IR,
    packages,
    dependencies: [],
    ...(cronMode === undefined ? {} : { workers: target(cronMode) }),
    ...(workers === undefined
      ? {}
      : {
          runwayConfig: Object.fromEntries(
            Object.entries(workers).map(([environment, block]) => [
              environment,
              { scheduler: { workers: block } },
            ]),
          ),
        }),
  };
}

/** A manifest whose actions are the cron actions `crons` (key to schedule, or key to schedule and time zone). */
function manifestOf(
  crons: Readonly<Record<string, string | readonly [string, string]>>,
): StackraManifest {
  return {
    actions: Object.entries(crons).map(([key, cron]) => ({
      kind: "action",
      key,
      class: "CronAction",
      job: {
        cron:
          typeof cron === "string" ? { schedule: cron } : { schedule: cron[0], timeZone: cron[1] },
      },
    })),
  } as unknown as StackraManifest;
}

const CRONS = manifestOf({
  "billing.invoice.send_reminders@1": "0 9 * * *",
  "billing.invoice.close_month@1": "0 0 1 * *",
  "billing.usage.rollup@1": "0  9 * * *",
});

describe("workerCronsOf", () => {
  it("writes nothing for a service with no Workers target, or a member that is not a service", () => {
    expect(workerCronsOf(irOf(undefined), CRONS)).toEqual([]);
    expect(workerCronsOf({ ...irOf("tick"), layout: "package" }, CRONS)).toEqual([]);
  });

  it("writes one minute trigger that ticks in tick mode", () => {
    expect(workerCronsOf(irOf("tick"), CRONS)).toEqual([{ cron: "* * * * *", runs: "tick" }]);
  });

  it("adds the relay and the workflow tick to the minute trigger when the service runs them", () => {
    const ir = irOf("tick", ["@stackra/scheduler", "@stackra/workflow", "@stackra/outbox"]);
    expect(workerCronsOf(ir, CRONS)).toEqual([{ cron: "* * * * *", runs: "tick relay workflows" }]);
  });

  it("reads a task's package from the dependencies too", () => {
    const ir: MemberIR = {
      ...irOf("tick", []),
      dependencies: [
        {
          package: "@stackra/outbox",
          manifest: { member: "outbox", package: "@stackra/outbox", version: "0.1.0" } as never,
        },
      ],
    };
    expect(workerCronsOf(ir, manifestOf({}))).toEqual([{ cron: "* * * * *", runs: "relay" }]);
  });

  it("writes nothing for a Workers service that schedules nothing and runs no task", () => {
    expect(workerCronsOf(irOf("tick", []), manifestOf({}))).toEqual([]);
    expect(workerCronsOf(irOf("triggers", []), manifestOf({}))).toEqual([]);
  });

  it("gives each UTC action expression a trigger in triggers mode, grouping identical expressions", () => {
    const ir = irOf("triggers", ["@stackra/scheduler", "@stackra/outbox"]);
    expect(workerCronsOf(ir, CRONS)).toEqual([
      { cron: "* * * * *", runs: "schedules relay" },
      {
        cron: "0 9 * * *",
        runs: "fire:billing.invoice.send_reminders@1 fire:billing.usage.rollup@1",
      },
      { cron: "0 0 1 * *", runs: "fire:billing.invoice.close_month@1" },
    ]);
  });

  it("lets an action that runs every minute share the minute trigger", () => {
    const manifest = manifestOf({
      "billing.meter.flush@1": "* * * * *",
      "billing.invoice.close_month@1": "0 0 1 * *",
    });
    expect(workerCronsOf(irOf("triggers", ["@stackra/workflow"]), manifest)).toEqual([
      { cron: "* * * * *", runs: "schedules fire:billing.meter.flush@1 workflows" },
      { cron: "0 0 1 * *", runs: "fire:billing.invoice.close_month@1" },
    ]);
  });

  it("keeps a zoned action on the minute tick, which then ticks the cron actions too", () => {
    const manifest = manifestOf({
      "billing.invoice.send_reminders@1": ["0 9 * * *", "Asia/Dubai"],
      "billing.invoice.close_month@1": ["0 0 1 * *", "Etc/UTC"],
    });
    expect(workerCronsOf(irOf("triggers"), manifest)).toEqual([
      { cron: "* * * * *", runs: "tick" },
      { cron: "0 0 1 * *", runs: "fire:billing.invoice.close_month@1" },
    ]);
  });

  it("writes an action's day of the week by name, since Cloudflare counts 1 as Sunday", () => {
    const manifest = manifestOf({
      "billing.invoice.weekly@1": "30 6 * * 1",
      "billing.invoice.weekdays@1": "30 6 * * mon-fri",
      "billing.invoice.sunday@1": "0 0 * * 0",
    });
    expect(workerCronsOf(irOf("triggers"), manifest)).toEqual([
      { cron: "* * * * *", runs: "schedules" },
      { cron: "30 6 * * MON", runs: "fire:billing.invoice.weekly@1" },
      { cron: "30 6 * * MON,TUE,WED,THU,FRI", runs: "fire:billing.invoice.weekdays@1" },
      { cron: "0 0 * * SUN", runs: "fire:billing.invoice.sunday@1" },
    ]);
  });

  it("keeps an action whose day of the month and day of the week are both set on the minute tick", () => {
    const manifest = manifestOf({
      "billing.invoice.first_or_monday@1": "0 9 1 * 1",
      "billing.invoice.close_month@1": "0 0 1 * *",
    });
    expect(workerCronsOf(irOf("triggers"), manifest)).toEqual([
      { cron: "* * * * *", runs: "tick" },
      { cron: "0 0 1 * *", runs: "fire:billing.invoice.close_month@1" },
    ]);
  });

  it("writes the minute expression's day of the week by name and refuses one no trigger can say", () => {
    const named = irOf("tick", ["@stackra/scheduler"], { staging: { tickCron: "* 8-18 * * 1-5" } });
    expect(workerCronsOf(named, CRONS)).toEqual([
      { cron: "* 8-18 * * MON,TUE,WED,THU,FRI", runs: "tick" },
    ]);
    const both = irOf("tick", ["@stackra/scheduler"], { staging: { tickCron: "* * 1 * 1" } });
    expect(planWorkerCrons(both, CRONS)).toMatchObject({
      tickCron: "* * * * *",
      problems: ['scheduler.workers.tickCron is invalid ("* * 1 * 1")'],
    });
  });

  it("refuses a trigger cap above what any Cloudflare account takes", () => {
    const ir = irOf("triggers", ["@stackra/scheduler"], { staging: { maxTriggers: 251 } });
    expect(planWorkerCrons(ir, CRONS)).toMatchObject({
      maxTriggers: 5,
      problems: ["scheduler.workers.maxTriggers is invalid (251)"],
    });
  });

  it("falls back to the one tick trigger past maxTriggers", () => {
    const ir = irOf("triggers", ["@stackra/scheduler", "@stackra/outbox"], {
      staging: { maxTriggers: 2 },
      production: { maxTriggers: 2 },
    });
    expect(workerCronsOf(ir, CRONS)).toEqual([{ cron: "* * * * *", runs: "tick relay" }]);
    expect(planWorkerCrons(ir, CRONS)).toMatchObject({ wanted: 3, fellBack: true, maxTriggers: 2 });
  });

  it("keeps triggers mode at exactly maxTriggers", () => {
    const ir = irOf("triggers", ["@stackra/scheduler"], { staging: { maxTriggers: 3 } });
    expect(workerCronsOf(ir, CRONS)).toHaveLength(3);
    expect(planWorkerCrons(ir, CRONS).fellBack).toBe(false);
  });

  it("takes the mode and the minute expression from Runway's config over the IR", () => {
    const ir = irOf("tick", ["@stackra/scheduler"], {
      staging: { mode: "triggers", tickCron: "*/2  * * * *" },
      production: { mode: "triggers", tickCron: "*/2 * * * *" },
    });
    expect(workerCronsOf(ir, CRONS)[0]).toEqual({ cron: "*/2 * * * *", runs: "schedules" });
    expect(workerCronsOf(ir, CRONS)).toHaveLength(3);
  });

  it("uses the defaults when the Workers environments disagree, and says so", () => {
    const ir = irOf("triggers", ["@stackra/scheduler"], {
      staging: { tickCron: "*/5 * * * *" },
      production: { tickCron: "*/2 * * * *", maxTriggers: "many" },
    });
    const plan = planWorkerCrons(ir, CRONS);
    expect(plan.tickCron).toBe("* * * * *");
    expect(plan.maxTriggers).toBe(5);
    expect(plan.problems).toEqual([
      'scheduler.workers.tickCron differs across the Workers environments ("*/5 * * * *", "*/2 * * * *")',
      'scheduler.workers.maxTriggers is invalid ("many")',
    ]);
  });

  it("ignores Runway config of an environment that does not send the service to Workers", () => {
    const ir = irOf("tick", ["@stackra/scheduler"], {
      dev: { mode: "triggers", tickCron: "*/9 * * * *" },
    });
    expect(workerCronsOf(ir, CRONS)).toEqual([{ cron: "* * * * *", runs: "tick" }]);
  });
});
