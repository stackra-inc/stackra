/**
 * Stackra file contract:
 * Purpose: unit tests of `deliveryDelay`: the seconds until an instant, rounded up; at least one second for a time
 *          already passed or unreadable; the job curve's backoff by delivery attempt (with its added jitter); and never
 *          past Queues' 12-hour cap.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0148 (decision 1).
 */
import { describe, expect, it } from "@stackra/testing";

import { deliveryDelay } from "#worker/functions/delivery-delay.function";

const NOW = new Date("2026-12-06T12:00:00.000Z");

describe(deliveryDelay, () => {
  it("waits until an instant, rounded up, from one second to the cap", () => {
    expect(deliveryDelay({ until: "2026-12-06T12:00:30.200Z" }, NOW)).toBe(31);
    expect(deliveryDelay({ until: "2026-12-06T11:59:00.000Z" }, NOW)).toBe(1);
    expect(deliveryDelay({ until: "2026-12-06T12:00:00.000Z" }, NOW)).toBe(1);
    expect(deliveryDelay({ until: "not a time" }, NOW)).toBe(1);
    expect(deliveryDelay({ until: "2026-12-10T12:00:00.000Z" }, NOW)).toBe(43_200);
  });

  it("backs off on the job curve by delivery attempt, within the cap", () => {
    const first = deliveryDelay({ attempts: 1 }, NOW);
    expect(first).toBeGreaterThanOrEqual(10);
    expect(first).toBeLessThanOrEqual(15);
    const third = deliveryDelay({ attempts: 3 }, NOW);
    expect(third).toBeGreaterThanOrEqual(40);
    expect(third).toBeLessThanOrEqual(60);
    expect(deliveryDelay({ attempts: 0 }, NOW)).toBeGreaterThanOrEqual(10);
    expect(deliveryDelay({ attempts: 99 }, NOW)).toBeLessThanOrEqual(3600);
  });
});
