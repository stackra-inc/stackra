/**
 * Stackra file contract:
 * Purpose: unit tests of `dataRestorePlan` and `nextWindowStart` (ADR 0544 decisions 8 and 12): a restore goes to a new
 *          name by default, restores to the requested time on the scratch node, reaches the admin URL only through the
 *          `$DATABASE_ADMIN_URL` variable mapped from the cluster's NAME, and cleans the scratch copy up; a name that is
 *          not a plain Postgres name or a time that is not ISO is refused; the maintenance window's next start follows
 *          the time zone (Berlin in winter is UTC+1), answers the current window while it is open, and moves to next
 *          week once it has closed.
 * Boundary: test only; pure functions.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0544 (decisions 8, 12; proposed, STA-3616).
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { euMain } from "#core/functions/__tests__/fixtures/data-eu-main.fixture";
import { dataRestorePlan } from "#core/functions/data-restore-plan.function";
import { nextWindowStart } from "#core/functions/next-window-start.function";

describe("dataRestorePlan", () => {
  it("restores one database to a new name at the requested time", () => {
    const steps = dataRestorePlan(euMain(), {
      database: "pay_production",
      target: "2026-12-08T10:15:00Z",
      scratchNode: "data-hel1-1",
    });
    const lines = steps.map((step) => `${step.command} ${step.args.join(" ")}`);
    expect(lines[0]).toContain("--stanza=eu-main");
    expect(lines[0]).toContain("--target=2026-12-08T10:15:00.000Z");
    expect(lines.join("\n")).toContain("pay_production_restored_20261208t101500");
    expect(lines.at(-1)).toContain("rm -rf /data/restore/pay_production_restored_20261208t101500");
    const withAdmin = steps.filter((step) => step.env !== undefined);
    expect(withAdmin.map((step) => step.env)).toEqual([
      { DATABASE_ADMIN_URL: "$DATA_EU_MAIN_ADMIN_URL" },
      { DATABASE_ADMIN_URL: "$DATA_EU_MAIN_ADMIN_URL" },
    ]);
  });

  it("refuses names and times it cannot trust", () => {
    expect(() =>
      dataRestorePlan(euMain(), {
        database: "pay; drop",
        target: "2026-12-08T10:15:00Z",
        scratchNode: "data-hel1-1",
      }),
    ).toThrow(RunwayInvalidError);
    expect(() =>
      dataRestorePlan(euMain(), {
        database: "pay_production",
        target: "yesterday",
        scratchNode: "data-hel1-1",
      }),
    ).toThrow(RunwayInvalidError);
  });
});

describe("nextWindowStart", () => {
  const window = {
    day: "sunday",
    start: "02:00",
    minutes: 120,
    timeZone: "Europe/Berlin",
  } as const;

  it("answers the next Sunday 02:00 Berlin time in UTC", () => {
    expect(nextWindowStart(window, new Date("2026-12-08T12:00:00Z")).toISOString()).toBe(
      "2026-12-13T01:00:00.000Z",
    );
  });

  it("answers the open window's start, and next week's once it closes", () => {
    expect(nextWindowStart(window, new Date("2026-12-13T02:00:00Z")).toISOString()).toBe(
      "2026-12-13T01:00:00.000Z",
    );
    expect(nextWindowStart(window, new Date("2026-12-13T03:30:00Z")).toISOString()).toBe(
      "2026-12-20T01:00:00.000Z",
    );
  });

  it("follows summer time", () => {
    expect(nextWindowStart(window, new Date("2026-07-01T00:00:00Z")).toISOString()).toBe(
      "2026-07-05T00:00:00.000Z",
    );
  });
});
