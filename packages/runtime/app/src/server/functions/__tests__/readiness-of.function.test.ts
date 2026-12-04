/**
 * Stackra file contract:
 * Purpose: unit tests of `readinessOf`: a round names the down indicators (one that throws or runs past
 *          `HEALTH_TIMEOUT_MS` counts as down, `degraded` does not); concurrent callers share one round
 *          (single-flight); a finished round is reused for `READINESS_CACHE_MS` and runs again after it; `onNotReady`
 *          gets the down names once per round, never an indicator's detail.
 * Boundary: test only; indicators are fakes, the clock is injected and the timeout runs on fake timers.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; registry gap R-27; STA-3274 (review MEDIUM-1: single-flight and cached
 *                     readiness).
 */
import { HealthIndicator, HealthStatus } from "@stackra/contracts";
import type { HealthReport } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { HEALTH_TIMEOUT_MS } from "#server/constants/health-timeout.constant";
import { READINESS_CACHE_MS } from "#server/constants/readiness-cache.constant";
import { readinessOf } from "#server/functions/readiness-of.function";

/** An indicator that answers with `run`, counting its checks. */
class FakeIndicator extends HealthIndicator {
  /** How many times `check` ran. */
  checks = 0;

  constructor(
    readonly name: string,
    private readonly run: () => Promise<HealthReport>,
  ) {
    super();
  }

  check(): Promise<HealthReport> {
    this.checks += 1;
    return this.run();
  }
}

/** An indicator that reports `status`, with a detail that must never leave it. */
const reports = (name: string, status: HealthStatus): FakeIndicator =>
  new FakeIndicator(name, async () => ({ status, detail: "secret host db.internal" }));

describe(readinessOf, () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("names the down indicators; degraded is ready; a throwing or silent one is down", async () => {
    vi.useFakeTimers();
    const throwing = new FakeIndicator("queue", () => Promise.reject(new Error("boom")));
    const silent = new FakeIndicator("mail", () => new Promise(() => {}));
    const round = readinessOf([
      reports("postgres", HealthStatus.Down),
      reports("redis", HealthStatus.Degraded),
      throwing,
      silent,
    ]);
    const pending = round();
    await vi.advanceTimersByTimeAsync(HEALTH_TIMEOUT_MS);
    expect(await pending).toEqual({ down: ["postgres", "queue", "mail"] });
    expect(await readinessOf([reports("redis", HealthStatus.Degraded)])()).toEqual({ down: [] });
  });

  it("shares one round between concurrent callers", async () => {
    const database = reports("database", HealthStatus.Up);
    const round = readinessOf([database]);
    const answers = await Promise.all([round(), round(), round()]);
    expect(answers).toEqual([{ down: [] }, { down: [] }, { down: [] }]);
    expect(database.checks).toBe(1);
  });

  it("reuses a finished round for READINESS_CACHE_MS, then runs again", async () => {
    let clock = 1000;
    const database = reports("database", HealthStatus.Up);
    const round = readinessOf([database], { now: () => clock });
    await round();
    clock += READINESS_CACHE_MS - 1;
    await round();
    expect(database.checks).toBe(1);
    clock += 1;
    await round();
    expect(database.checks).toBe(2);
  });

  it("calls onNotReady with the down names once per round, never a detail", async () => {
    let clock = 0;
    const seen: (readonly string[])[] = [];
    const round = readinessOf([reports("database", HealthStatus.Down)], {
      now: () => clock,
      onNotReady: (down) => seen.push(down),
    });
    await Promise.all([round(), round()]);
    await round();
    expect(seen).toEqual([["database"]]);
    clock += READINESS_CACHE_MS;
    await round();
    expect(seen).toEqual([["database"], ["database"]]);
    expect(JSON.stringify(seen)).not.toContain("db.internal");
  });
});
