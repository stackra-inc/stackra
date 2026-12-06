/**
 * Stackra file contract:
 * Purpose: unit tests of `runScheduleConformance`: the memory driver meets every case but the transaction one, which
 *          it documents it cannot meet (no transaction); the suite finds a driver that records a fire twice, moves a
 *          watermark back or leaks another scope's schedule; a case that throws is a miss of that case only; `skip`
 *          drops a case by id; each case gets a driver from `make`.
 * Boundary: test only; the broken drivers are the memory driver with one method replaced.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0142 (every driver passes its port's suite); ADR 0542 (conformance
 *                     plan).
 */
import type { ScopeRef } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { MemoryScheduleDriver } from "#core/drivers/memory-schedule.driver";
import { runScheduleConformance } from "#testing/functions/run-schedule-conformance.function";

/** Every case id, in run order. */
const CASES = [
  "schedule.add-list",
  "schedule.scope-apart",
  "schedule.fire-once",
  "schedule.forget-fires",
  "schedule.watermarks",
  "schedule.claim",
  "schedule.transaction",
];

/** The cases of `results` that missed something. */
const missed = (results: readonly { caseId: string; mismatches: readonly string[] }[]) =>
  results.filter((result) => result.mismatches.length > 0).map((result) => result.caseId);

describe("runScheduleConformance", () => {
  it("passes the memory driver on every case but the transaction one it documents", async () => {
    const results = await runScheduleConformance(() => new MemoryScheduleDriver(), {
      skip: ["schedule.transaction"],
    });
    expect(results.map((result) => result.caseId)).toEqual(CASES.slice(0, -1));
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("passes one shared memory driver too: every case keeps to its own rows", async () => {
    const shared = new MemoryScheduleDriver();
    const results = await runScheduleConformance(() => shared, { skip: ["schedule.transaction"] });
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });

  it("finds the transaction rule the memory driver cannot meet", async () => {
    const results = await runScheduleConformance(() => new MemoryScheduleDriver());
    expect(missed(results)).toEqual(["schedule.transaction"]);
  });

  it("finds a driver that records a fire twice", async () => {
    const results = await runScheduleConformance(() => {
      const driver = new MemoryScheduleDriver();
      driver.recordFire = () => Promise.resolve(true);
      return driver;
    });
    expect(missed(results)).toEqual(
      expect.arrayContaining(["schedule.fire-once", "schedule.forget-fires"]),
    );
  });

  it("finds a driver that moves a watermark back", async () => {
    const results = await runScheduleConformance(() => {
      const driver = new MemoryScheduleDriver();
      const marks = new Map<string, Date>();
      driver.advance = (keys, at) => {
        for (const key of keys) marks.set(key, at);
        return Promise.resolve();
      };
      driver.watermarks = () => Promise.resolve(new Map(marks));
      return driver;
    });
    expect(missed(results)).toContain("schedule.watermarks");
  });

  it("finds a driver that lets one scope remove another's schedule", async () => {
    const results = await runScheduleConformance(() => {
      const driver = new MemoryScheduleDriver();
      const remove = driver.remove.bind(driver);
      driver.remove = async (id, _scope: ScopeRef) => {
        const found = await driver.load(id);
        return found === undefined ? false : remove(id, found.scope);
      };
      return driver;
    });
    expect(missed(results)).toContain("schedule.scope-apart");
  });

  it("counts a case that throws as a miss of that case only", async () => {
    const results = await runScheduleConformance(() => {
      const driver = new MemoryScheduleDriver();
      driver.claim = () => Promise.reject(new Error("claim exploded"));
      return driver;
    });
    const claim = results.find((result) => result.caseId === "schedule.claim");
    expect(claim?.mismatches).toEqual(["threw: claim exploded"]);
    expect(missed(results)).toEqual(["schedule.claim", "schedule.transaction"]);
  });

  it("asks make for one driver per case that runs", async () => {
    let made = 0;
    await runScheduleConformance(
      () => {
        made += 1;
        return new MemoryScheduleDriver();
      },
      { skip: ["schedule.transaction", "schedule.claim"] },
    );
    expect(made).toBe(CASES.length - 2);
  });
});
