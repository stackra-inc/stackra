/**
 * Stackra file contract:
 * Purpose: unit tests of `emitEncoreCronJobs`: a service with a cron action gets one CronJob firing its locked key on
 *          its schedule and the stored schedules' minute tick, each with an internal endpoint run through the server
 *          app's handlers outside its load-shedding bulkhead; the self-hosted trigger (`startInProcessScheduler`
 *          ticking `SchedulerService.tick()` through the handlers, STA-3273) after them; no file for a package, an app
 *          or a service that schedules nothing.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0148 (decisions 4 and 6); ADR 0266 (decision 4.6).
 */
import { describe, expect, it } from "@stackra/testing";

import { ENCORE_APP_IMPORT } from "#core/constants/encore-app-import.constant";
import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreCronJobs } from "#core/functions/emit-encore-cron-jobs.function";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { WEB_APP_IR } from "#core/__tests__/fixtures/web-app-ir.fixture";

/** The CronJob ids billing's service gets when `member` runs it, its manifest built for that member. */
function idsOf(member: string): string[] {
  const ir = { ...BILLING_IR, member };
  return [
    ...(emitEncoreCronJobs(ir, buildManifest(ir).manifest)?.content ?? "").matchAll(
      /new CronJob\("([^"]+)"/g,
    ),
  ].map((match) => match[1] ?? "");
}

describe("emitEncoreCronJobs", () => {
  it("emits a CronJob per cron action and the stored schedules' tick", () => {
    const file = emitEncoreCronJobs(BILLING_IR, buildManifest(BILLING_IR).manifest);
    expect(file?.path).toBe("stackra-encore/billing/cron.ts");
    const content = file?.content ?? "";
    expect(content).toContain('import { CronJob } from "encore.dev/cron";');
    expect(content).toContain(ENCORE_APP_IMPORT);
    expect(content).toContain(
      [
        'export const billingInvoiceSendReminders1Job = new CronJob("billing-billing-invoice-send-reminders-1", {',
        '  title: "billing.invoice.send_reminders@1",',
        '  schedule: "0 9 * * *",',
        "  endpoint: billingInvoiceSendReminders1,",
        "});",
      ].join("\n"),
    );
    expect(content).toContain(
      '      await container.get(SchedulerService).fire("billing.invoice.send_reminders@1");',
    );
    expect(content).toContain('new CronJob("billing-scheduler-schedules", {');
    expect(content).toContain(
      "      await container.get(SchedulerService).tick(undefined, { crons: false });",
    );
    expect(content).toContain("api({ expose: false }");
  });

  it("ends with the in-process trigger, which ticks this member's own crons and its stored schedules (STA-3273)", () => {
    const content =
      emitEncoreCronJobs(BILLING_IR, buildManifest(BILLING_IR).manifest)?.content ?? "";
    expect(content).toContain(
      'import { SchedulerService, startInProcessScheduler } from "@stackra/scheduler";',
    );
    expect(
      content.trimEnd().endsWith(
        [
          // A process that does not host this member (STACKRA_HOSTED_SERVICES) starts no timer for it.
          "if (app.hosted !== false)",
          "  startInProcessScheduler({",
          "    tick: () =>",
          "      app.handlers.run(",
          "        async (container) => {",
          '          await container.get(SchedulerService).tick(undefined, { crons: ["billing.invoice.send_reminders@1"] });',
          "        },",
          "        // Never shed, as the CronJobs above: a minute's tick turned away would be a run lost (STA-1467).",
          "        { shed: false },",
          "      ),",
          "  });",
        ].join("\n"),
      ),
    ).toBe(true);
  });

  it("names every CronJob after the member, so two members of one Encore app running one cron action differ (STA-2932)", () => {
    // Two members that host the same package (data-maintenance, say) run the same locked cron keys.
    const billing = idsOf("billing");
    const payments = idsOf("payments");
    expect(billing).toContain("billing-billing-invoice-send-reminders-1");
    expect(payments).toContain("payments-billing-invoice-send-reminders-1");
    expect(billing.length).toBeGreaterThan(1);
    expect(billing.filter((id) => payments.includes(id))).toEqual([]);
  });

  it("runs every CronJob outside the load-shedding bulkhead, since Encore never retries one (STA-1467)", () => {
    const content =
      emitEncoreCronJobs(BILLING_IR, buildManifest(BILLING_IR).manifest)?.content ?? "";
    const runs = content.split("await app.handlers.run(").slice(1);
    expect(runs).toHaveLength(2);
    for (const run of runs)
      expect(run.slice(0, run.indexOf("\n  );"))).toContain("{ shed: false },");
    expect(content).toContain(
      [
        "  await app.handlers.run(",
        "    async (container) => {",
        '      await container.get(SchedulerService).fire("billing.invoice.send_reminders@1");',
        "    },",
      ].join("\n"),
    );
  });

  it("loads the running environment, then the Encore database, ahead of the server app (STA-2844)", () => {
    const content =
      emitEncoreCronJobs(BILLING_IR, buildManifest(BILLING_IR).manifest)?.content ?? "";
    const lines = content.split("\n").filter((line) => line.startsWith("import "));
    expect(lines.slice(0, 2)).toEqual(['import "./environment";', 'import "./database";']);
    expect(lines.indexOf('import "./database";')).toBeLessThan(lines.indexOf(ENCORE_APP_IMPORT));
  });

  it("names each CronJob as the manifest locks or adopts it, keeping its endpoint (STA-2933)", () => {
    const ir = {
      ...BILLING_IR,
      encore: { crons: { "billing.invoice.send_reminders@1": "finance-reminders" } },
    };
    const content = emitEncoreCronJobs(ir, buildManifest(ir).manifest)?.content ?? "";
    expect(content).toContain(
      'export const billingInvoiceSendReminders1Job = new CronJob("finance-reminders", {',
    );
    expect(content).toContain("  endpoint: billingInvoiceSendReminders1,");
    // The tick the service does not adopt keeps its derived id, named after the member (STA-2932).
    expect(content).toContain(
      'export const schedulerSchedulesJob = new CronJob("billing-scheduler-schedules", {',
    );
  });

  it("writes nothing for a package, an app or a service that schedules nothing", () => {
    expect(
      emitEncoreCronJobs(LOYALTY_KIT_IR, buildManifest(LOYALTY_KIT_IR).manifest),
    ).toBeUndefined();
    expect(emitEncoreCronJobs(WEB_APP_IR, buildManifest(WEB_APP_IR).manifest)).toBeUndefined();
    // No cron action and no @stackra/scheduler: a service that runs the scheduler still gets the minute tick.
    const quiet = {
      ...BILLING_IR,
      classes: BILLING_IR.classes.filter((item) => item.kind !== "action"),
      packages: (BILLING_IR.packages ?? []).filter((name) => name !== "@stackra/scheduler"),
      dependencies: BILLING_IR.dependencies.filter(
        (dependency) => dependency.package !== "@stackra/scheduler",
      ),
    };
    expect(emitEncoreCronJobs(quiet, buildManifest(quiet).manifest)).toBeUndefined();
  });
});
