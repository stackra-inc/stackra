/**
 * Stackra file contract:
 * Purpose: unit tests of `cronMatches`: the minute tick fires every minute; numbers, ranges, steps, lists and names
 *          match in UTC; weekday 7 is Sunday; a restricted day of month and day of week match on either; and an
 *          expression it cannot read answers undefined instead of a guess.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 4); STA-3294 (Q10).
 */
import { describe, expect, it } from "@stackra/testing";

import { cronMatches } from "#node/dev-worker/functions/cron-matches.function";

/** Monday 2026-12-07 10:15 UTC. */
const MONDAY = new Date("2026-12-07T10:15:30Z");

describe("cronMatches", () => {
  it("fires the minute tick every minute", () => {
    expect(cronMatches("* * * * *", MONDAY)).toBe(true);
    expect(cronMatches("* * * * *", new Date("2026-01-01T00:00:00Z"))).toBe(true);
  });

  it("matches numbers, ranges, steps and lists in UTC", () => {
    expect(cronMatches("15 10 * * *", MONDAY)).toBe(true);
    expect(cronMatches("16 10 * * *", MONDAY)).toBe(false);
    expect(cronMatches("*/5 * * * *", MONDAY)).toBe(true);
    expect(cronMatches("*/7 * * * *", MONDAY)).toBe(false);
    expect(cronMatches("0-20/15 9-11 * * *", MONDAY)).toBe(true);
    expect(cronMatches("5,15,25 10 7 12 *", MONDAY)).toBe(true);
    // `5/10` runs from 5 to the end of the field: 5, 15, 25, …
    expect(cronMatches("5/10 * * * *", MONDAY)).toBe(true);
  });

  it("reads month and weekday names, and 7 as Sunday", () => {
    expect(cronMatches("15 10 * DEC MON-FRI", MONDAY)).toBe(true);
    expect(cronMatches("15 10 * * SAT,SUN", MONDAY)).toBe(false);
    expect(cronMatches("0 0 * * 7", new Date("2026-12-06T00:00:00Z"))).toBe(true);
  });

  it("matches a restricted day of month or day of week on either", () => {
    // The 1st of the month, or any Monday.
    expect(cronMatches("15 10 1 * MON", MONDAY)).toBe(true);
    expect(cronMatches("15 10 1 * TUE", MONDAY)).toBe(false);
    // Only the day of month restricted: the weekday does not widen it.
    expect(cronMatches("15 10 1 * *", MONDAY)).toBe(false);
  });

  it("answers undefined for an expression it cannot read", () => {
    for (const expression of ["* * * *", "0 0 L * *", "0 0 * * MON#2", "61 * * * *", "*/0 * * * *"])
      expect(cronMatches(expression, MONDAY)).toBeUndefined();
  });
});
