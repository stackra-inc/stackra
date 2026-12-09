/**
 * Stackra file contract:
 * Purpose: unit tests of `NoneAppApprovalChallengesDriver` (STA-3922): it fails closed. Storing a challenge and binding a
 *          device throw `AppApprovalRejectedError`; every read answers as for an unknown challenge or an unbound
 *          device; it keeps nothing between calls.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-1304; STA-3922.
 */
import { describe, expect, it } from "@stackra/testing";

import { AppApprovalPurpose, AppApprovalStatus } from "#contracts/index";
import type { AppApprovalChallenge } from "#contracts/index";
import { NoneAppApprovalChallengesDriver } from "#core/drivers/none-app-approval-challenges.driver";
import { AppApprovalRejectedError } from "#core/errors/app-approval-rejected.error";

const USER = "usr_01j9z3k4m5n6p7q8r9s0t1v2w3";
const T0 = new Date("2026-10-27T09:00:00Z");

/** A pending challenge for `USER` from `laptop`, created at `T0`. */
const CHALLENGE: AppApprovalChallenge = {
  id: "c1",
  purpose: AppApprovalPurpose.SignIn,
  requester: { device: "laptop", ip: "203.0.113.7", userAgent: "Firefox" },
  target: "rana@acme.example",
  principal: USER,
  number: 47,
  choices: [12, 47, 88, 30],
  pollHash: "p",
  tokenHash: "t1",
  scanned: false,
  status: AppApprovalStatus.Pending,
  createdAt: T0,
  expiresAt: new Date(T0.getTime() + 60_000),
};

describe("NoneAppApprovalChallengesDriver", () => {
  it("refuses to store a challenge or bind a device", async () => {
    const none = new NoneAppApprovalChallengesDriver();
    await expect(none.put(CHALLENGE)).rejects.toBeInstanceOf(AppApprovalRejectedError);
    await expect(none.bindDevice(USER, "phone")).rejects.toBeInstanceOf(AppApprovalRejectedError);
  });

  it("answers every read as for an unknown challenge or an unbound device", async () => {
    const none = new NoneAppApprovalChallengesDriver();
    await expect(none.put(CHALLENGE)).rejects.toThrow();
    expect(await none.get("c1")).toBeUndefined();
    expect(await none.byToken("t1")).toBeUndefined();
    expect(await none.pending(USER, T0)).toEqual([]);
    expect(await none.countSince({ device: "laptop" }, T0)).toBe(0);
    expect(await none.expire(T0)).toBe(0);
    expect(await none.isBound(USER, "phone")).toBe(false);
    expect(await none.unbindDevice(USER, "phone")).toBe(false);
  });
});
