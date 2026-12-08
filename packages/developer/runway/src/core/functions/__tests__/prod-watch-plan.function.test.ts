/**
 * Stackra file contract:
 * Purpose: unit tests of `prodWatchPlan` and `prodWatchUnits` (STA-3695): a runway with no watch, or an environment it
 *          does not watch, has no plan; the defaults are production, every 15 minutes and after each deploy; a declared
 *          block overrides each; the cron line follows the period; the schema refuses an absolute or climbing config
 *          path and a period under five minutes; and the systemd units run the CLI under the vault on the period.
 * Boundary: test only; parses runway objects in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3695.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import { parseRunway } from "#core/functions/parse-runway.function";
import { prodWatchPlan } from "#core/functions/prod-watch-plan.function";
import { prodWatchUnits } from "#core/functions/prod-watch-units.function";
import type { RootRunway } from "#core/types/root-runway.type";

/** A root runway with `observability`. */
const rootWith = (observability: Record<string, unknown> | undefined): RootRunway =>
  parseRunway("root", {
    version: 3,
    project: "tanel",
    environments: {},
    ...(observability === undefined ? {} : { observability }),
  }) as RootRunway;

const CONFIG = "apps/e2e/playwright.prod.config.ts";

describe("prodWatchPlan", () => {
  it("has no plan without a watch or for an environment it does not watch", () => {
    expect(prodWatchPlan(rootWith(undefined), RunwayEnvironment.Production)).toBeUndefined();
    expect(
      prodWatchPlan(rootWith({ prodWatch: { config: CONFIG } }), RunwayEnvironment.Staging),
    ).toBeUndefined();
  });

  it("watches production every 15 minutes and after each deploy by default", () => {
    expect(prodWatchPlan(rootWith({ prodWatch: { config: CONFIG } }), "production")).toEqual({
      environment: "production",
      config: CONFIG,
      command: ["pnpm", "exec", "playwright", "test", "--config", CONFIG],
      env: { PROD_WATCH_ENV: "production" },
      everyMinutes: 15,
      cron: "*/15 * * * *",
      afterDeploy: true,
    });
  });

  it("takes the declared environments, period and deploy switch", () => {
    const root = rootWith({
      prodWatch: {
        config: CONFIG,
        environments: ["staging", "production"],
        everyMinutes: 120,
        afterDeploy: false,
      },
    });
    expect(prodWatchPlan(root, "staging")).toMatchObject({
      environment: "staging",
      env: { PROD_WATCH_ENV: "staging" },
      everyMinutes: 120,
      cron: "0 */2 * * *",
      afterDeploy: false,
    });
    expect(
      prodWatchPlan(rootWith({ prodWatch: { config: CONFIG, everyMinutes: 25 } }), "production")
        ?.cron,
    ).toBe("*/20 * * * *");
    expect(
      prodWatchPlan(rootWith({ prodWatch: { config: CONFIG, everyMinutes: 1440 } }), "production")
        ?.cron,
    ).toBe("0 0 * * *");
  });

  it("refuses an absolute or climbing config path and a period under five minutes", () => {
    expect(() => rootWith({ prodWatch: { config: "/etc/playwright.config.ts" } })).toThrow();
    expect(() => rootWith({ prodWatch: { config: "../other/playwright.config.ts" } })).toThrow();
    expect(() => rootWith({ prodWatch: { config: CONFIG, everyMinutes: 1 } })).toThrow();
    expect(() => rootWith({ prodWatch: { config: CONFIG, schedule: "15m" } })).toThrow();
  });
});

describe("prodWatchUnits", () => {
  it("runs the CLI under the vault from the checkout on the plan's period", () => {
    const plan = prodWatchPlan(rootWith({ prodWatch: { config: CONFIG } }), "production");
    if (plan === undefined) throw new Error("expected a plan");
    const units = prodWatchUnits(plan, { project: "tanel", workingDirectory: "/home/build/tanel" });
    expect(units.name).toBe("tanel-prod-watch-production");
    expect(units.service).toContain("Type=oneshot");
    expect(units.service).toContain("WorkingDirectory=/home/build/tanel");
    expect(units.service).toContain(
      "ExecStart=/usr/bin/env infisical run --env=production --path=/ops -- pnpm exec stackra prod-watch run --env production",
    );
    expect(units.timer).toContain("OnUnitActiveSec=15min");
    expect(units.timer).toContain("Persistent=true");
    expect(units.timer).toContain("WantedBy=timers.target");
    expect(
      prodWatchUnits(plan, { project: "tanel", workingDirectory: "/srv", vaultPath: "/tanel" })
        .service,
    ).toContain("--path=/tanel");
  });
});
