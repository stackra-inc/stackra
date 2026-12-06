/**
 * Stackra file contract:
 * Purpose: unit tests of `checkWorkerCrons`: no warning without a Workers target or within the trigger cap;
 *          `worker_cron_triggers_capped` when triggers mode fell back to the minute tick; `worker_cron_settings_invalid`
 *          for each `scheduler.workers` field the Workers environments disagree on; every finding is a warning.
 * Boundary: test only; the IR is the billing fixture with its Workers target and Runway config replaced.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); STA-340.
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { checkWorkerCrons } from "#core/functions/check-worker-crons.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** Three cron actions on three expressions. */
const MANIFEST = {
  actions: ["0 9 * * *", "0 0 1 * *", "30 6 * * 1"].map((schedule, index) => ({
    kind: "action",
    key: `billing.job.run${index}@1`,
    class: `Run${index}Action`,
    job: { cron: { schedule } },
  })),
} as unknown as StackraManifest;

/** The billing service on Workers in triggers mode, with `block` as Runway's scheduler block per environment. */
const irOf = (
  blocks: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {},
): MemberIR => ({
  ...BILLING_IR,
  packages: ["@stackra/scheduler"],
  dependencies: [],
  workers: {
    environments: ["staging", "production"],
    cronMode: "triggers",
    secretsStore: {},
    version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
    probes: { health: "/healthz", ready: "/readyz" },
  },
  runwayConfig: Object.fromEntries(
    Object.entries(blocks).map(([environment, block]) => [
      environment,
      { scheduler: { workers: block } },
    ]),
  ),
});

describe("checkWorkerCrons", () => {
  it("finds nothing without a Workers target or within the cap", () => {
    expect(checkWorkerCrons(BILLING_IR, MANIFEST)).toEqual([]);
    // the minute trigger and three action triggers: four, within the default five
    expect(checkWorkerCrons(irOf(), MANIFEST)).toEqual([]);
  });

  it("warns when triggers mode fell back to the minute tick", () => {
    const [warning, ...rest] = checkWorkerCrons(irOf({ staging: { maxTriggers: 3 } }), MANIFEST);
    expect(rest).toEqual([]);
    expect(warning).toMatchObject({
      code: "worker_cron_triggers_capped",
      file: "runway.yaml",
      subject: BILLING_IR.package,
      severity: "warning",
    });
    expect(warning?.message).toContain("needs 4 Cron Triggers in triggers mode");
    expect(warning?.message).toContain("(3)");
  });

  it("warns for each field the Workers environments disagree on", () => {
    const warnings = checkWorkerCrons(
      irOf({ staging: { mode: "tick" }, production: { mode: "triggers", maxTriggers: 0 } }),
      MANIFEST,
    );
    expect(warnings.map((warning) => [warning.code, warning.severity])).toEqual([
      ["worker_cron_settings_invalid", "warning"],
      ["worker_cron_settings_invalid", "warning"],
    ]);
    expect(warnings[0]?.message).toContain("scheduler.workers.mode differs");
    expect(warnings[1]?.message).toContain("scheduler.workers.maxTriggers is invalid (0)");
  });
});
