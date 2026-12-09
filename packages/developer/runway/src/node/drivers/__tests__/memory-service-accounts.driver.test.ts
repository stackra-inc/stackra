/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryServiceAccountsDriver` (STA-3586): an unknown account is `null`; a created one gets the
 *          next stand-in user id and is found by its name; an issued key's stand-in file names its key id and user id;
 *          an account's key expiry is the latest of its issued keys (`null` with none); creations and issues are
 *          recorded in order; `listKeys` answers each issued key's dates and each seeded expiry as an epoch key, and
 *          `revokeKey` removes one and records it (STA-3977 F9).
 * Boundary: test only; in memory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3586; STA-3977 (F9).
 */
import { describe, expect, it } from "@stackra/testing";

import { MemoryServiceAccountsDriver } from "#node/drivers/memory-service-accounts.driver";

describe(MemoryServiceAccountsDriver, () => {
  it("finds, creates, issues keys for and answers the latest key expiry of accounts by name", async () => {
    const accounts = new MemoryServiceAccountsDriver();
    accounts.accounts.set("svc.notify.notifications.production", "7");

    expect(await accounts.find("svc.notify.notifications.production")).toBe("7");
    expect(await accounts.find("svc.pay.payments.production")).toBeNull();
    const id = await accounts.create("svc.pay.payments.production");
    expect(await accounts.find("svc.pay.payments.production")).toBe(id);
    const key = await accounts.issueKey(id, new Date("2027-01-01T00:00:00.000Z"));

    expect(JSON.parse(key.file)).toMatchObject({ keyId: key.id, userId: id });
    expect(await accounts.keyExpiry("7")).toBeNull();
    await accounts.issueKey(id, new Date("2026-06-01T00:00:00.000Z"));
    expect(await accounts.keyExpiry(id)).toEqual(new Date("2027-01-01T00:00:00.000Z"));
    expect(accounts.calls).toEqual([
      "create svc.pay.payments.production",
      `issueKey ${id} 2027-01-01T00:00:00.000Z`,
      `issueKey ${id} 2026-06-01T00:00:00.000Z`,
    ]);
  });

  it("lists and revokes keys", async () => {
    const accounts = new MemoryServiceAccountsDriver();
    accounts.now = () => new Date("2026-12-07T00:00:00.000Z");
    accounts.keys.set("300", [new Date("2027-01-01T00:00:00.000Z")]);
    const issued = await accounts.issueKey("300", new Date("2027-12-07T00:00:00.000Z"));

    expect(await accounts.listKeys("300")).toEqual([
      {
        id: "seed-1",
        createdAt: new Date(0),
        expiresAt: new Date("2027-01-01T00:00:00.000Z"),
      },
      {
        id: issued.id,
        createdAt: new Date("2026-12-07T00:00:00.000Z"),
        expiresAt: new Date("2027-12-07T00:00:00.000Z"),
      },
    ]);
    await accounts.revokeKey("300", "seed-1");
    expect((await accounts.listKeys("300")).map((key) => key.id)).toEqual([issued.id]);
    expect(accounts.calls.at(-1)).toBe("revokeKey 300 seed-1");
  });
});
