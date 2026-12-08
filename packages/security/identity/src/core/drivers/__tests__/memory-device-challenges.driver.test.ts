/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryDeviceChallengesDriver` (STA-3682): a fresh challenge is spent once, a lapsed or
 *          unknown one is refused.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3682.
 */
import { describe, expect, it } from "@stackra/testing";

import { DeviceChallenges } from "#contracts/ports/device-challenges.port";
import { MemoryDeviceChallengesDriver } from "#core/drivers/memory-device-challenges.driver";

describe("MemoryDeviceChallengesDriver", () => {
  it("spends a fresh challenge once and refuses a lapsed or unknown one", async () => {
    const challenges = new MemoryDeviceChallengesDriver();
    expect(challenges).toBeInstanceOf(DeviceChallenges);
    const now = new Date();
    await challenges.issue("h1", new Date(now.getTime() + 60_000));
    await challenges.issue("h2", new Date(now.getTime() + 60_000));
    expect(await challenges.consume("h1", now)).toBe(true);
    expect(await challenges.consume("h1", now)).toBe(false);
    expect(await challenges.consume("h2", new Date(now.getTime() + 61_000))).toBe(false);
    expect(await challenges.consume("unknown", now)).toBe(false);
  });
});
