/**
 * Stackra file contract:
 * Purpose: unit tests of `cloudflareCronOf`: the day of the week is always written by name, because Cloudflare counts
 *          1 as Sunday where the scheduler counts 1 as Monday (and 0 is outside Cloudflare's range); a field that
 *          covers every day becomes `*`; the other fields pass through single-spaced; an expression whose day of the
 *          month and day of the week are both restricted, or that is not five readable fields, has no trigger.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4).
 */
import { describe, expect, it } from "@stackra/testing";

import { cloudflareCronOf } from "#core/functions/cloudflare-cron-of.function";

describe("cloudflareCronOf", () => {
  it("passes an expression with no day of the week through, single-spaced", () => {
    expect(cloudflareCronOf("* * * * *")).toBe("* * * * *");
    expect(cloudflareCronOf(" 0  9 * * * ")).toBe("0 9 * * *");
    expect(cloudflareCronOf("*/15 8-18 1 jan,jul *")).toBe("*/15 8-18 1 jan,jul *");
  });

  it("writes a numbered day of the week by name, so Cloudflare fires on the scheduler's day", () => {
    // 1 is Monday to the scheduler and Sunday to Cloudflare
    expect(cloudflareCronOf("30 6 * * 1")).toBe("30 6 * * MON");
    expect(cloudflareCronOf("30 6 * * 1-5")).toBe("30 6 * * MON,TUE,WED,THU,FRI");
    // 0 and 7 are both Sunday to the scheduler; 0 is outside Cloudflare's range
    expect(cloudflareCronOf("0 0 * * 0")).toBe("0 0 * * SUN");
    expect(cloudflareCronOf("0 0 * * 7")).toBe("0 0 * * SUN");
    expect(cloudflareCronOf("0 0 * * 5-7")).toBe("0 0 * * SUN,FRI,SAT");
  });

  it("reads names, steps and lists as the scheduler does", () => {
    expect(cloudflareCronOf("0 8 * * mon-fri")).toBe("0 8 * * MON,TUE,WED,THU,FRI");
    expect(cloudflareCronOf("0 8 * * */2")).toBe("0 8 * * SUN,TUE,THU,SAT");
    expect(cloudflareCronOf("0 8 * * 1/3")).toBe("0 8 * * SUN,MON,THU");
    expect(cloudflareCronOf("0 8 * * sat,Sun")).toBe("0 8 * * SUN,SAT");
  });

  it("writes a day-of-week field that covers every day as `*`", () => {
    expect(cloudflareCronOf("0 8 * * 0-6")).toBe("0 8 * * *");
    expect(cloudflareCronOf("0 8 1 * */1")).toBe("0 8 1 * *");
  });

  it("has no trigger when both day fields are restricted (classic cron ORs them)", () => {
    expect(cloudflareCronOf("0 9 1 * mon")).toBeUndefined();
    expect(cloudflareCronOf("0 9 */2 * 1-5")).toBeUndefined();
  });

  it("has no trigger for an expression it cannot read", () => {
    expect(cloudflareCronOf("* * * *")).toBeUndefined();
    expect(cloudflareCronOf("0 9 * * 8")).toBeUndefined();
    expect(cloudflareCronOf("0 9 * * mon#2")).toBeUndefined();
    expect(cloudflareCronOf("0 9 * * 5-1")).toBeUndefined();
    expect(cloudflareCronOf("0 9 * * 1/0")).toBeUndefined();
  });
});
