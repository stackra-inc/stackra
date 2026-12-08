/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryRoleGrantsDriver`: it is the `RoleGrants` driver; a grant is written once per principal,
 *          role and node and a repeat answers `false`; an expired grant counts for nothing and a new write renews it;
 *          `held` answers a principal's live grants in path then role order, without absent fields; `list` pages every
 *          kept grant in write order by its own cursor and refuses a size outside 1 to 100 or a foreign cursor;
 *          `revoke` removes once; malformed grants are refused before anything is kept.
 * Boundary: test only; the clock is a settable fake, so no time passes.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 7.3); ADR 0208 (decisions 1 and 2); ADR 0266.
 */
import { Driver } from "@stackra/container";
import { Clock, Port, type PublicId, type ScopeRef } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { RoleGrants } from "#contracts/ports/role-grants.port";
import { MemoryRoleGrantsDriver } from "#core/drivers/memory-role-grants.driver";

/** A clock a test moves by hand. */
class SettableClockDriver extends Driver(Clock) {
  /** The instant `now` answers. */
  at = new Date("2026-12-06T10:00:00.000Z");

  /** The set instant. */
  now(): Date {
    return new Date(this.at);
  }
}

const ROOT: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w1", path: "platform" };
const ACME: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w2", path: "platform.acme" };
const RIYADH: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2w3", path: "platform.acme.riyadh" };
const ADA = "usr_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"usr">;
const BOB = "usr_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"usr">;
const GRANTOR = "svc_01j9z3k4m5n6p7q8r9s0t1v2s1" as PublicId<"svc">;

/** A fresh driver and its clock. */
function setUp() {
  const clock = new SettableClockDriver();
  return { clock, grants: new MemoryRoleGrantsDriver(clock) };
}

describe(MemoryRoleGrantsDriver, () => {
  it("is the RoleGrants driver", () => {
    const { grants } = setUp();
    expect(grants).toBeInstanceOf(RoleGrants);
    expect(grants).toBeInstanceOf(Port);
  });

  it("writes a grant once per principal, role and node", async () => {
    const { grants } = setUp();
    expect(await grants.grant(ADA, { role: "owner", scope: ROOT, grantedBy: GRANTOR })).toBe(true);
    expect(await grants.grant(ADA, { role: "owner", scope: ROOT })).toBe(false);
    expect(await grants.grant(ADA, { role: "owner", scope: ACME })).toBe(true);
    expect(await grants.grant(ADA, { role: "manager", scope: ROOT })).toBe(true);
    expect(await grants.grant(BOB, { role: "owner", scope: ROOT })).toBe(true);
    expect(await grants.held(ADA)).toEqual([
      { role: "manager", scope: ROOT },
      { role: "owner", scope: ROOT, grantedBy: GRANTOR },
      { role: "owner", scope: ACME },
    ]);
  });

  it("counts an expired grant for nothing and renews it on a new write", async () => {
    const { clock, grants } = setUp();
    const expiresAt = new Date("2026-12-07T00:00:00.000Z");
    expect(await grants.grant(ADA, { role: "auditor", scope: ACME, expiresAt })).toBe(true);
    expect(await grants.held(ADA)).toEqual([{ role: "auditor", scope: ACME, expiresAt }]);
    clock.at = new Date("2026-12-07T00:00:00.000Z");
    expect(await grants.held(ADA)).toEqual([]);
    expect(await grants.grant(ADA, { role: "auditor", scope: ACME })).toBe(true);
    expect(await grants.held(ADA)).toEqual([{ role: "auditor", scope: ACME }]);
  });

  it("moves a renewed grant to the end of write order", async () => {
    const { clock, grants } = setUp();
    await grants.grant(ADA, {
      role: "auditor",
      scope: ACME,
      expiresAt: new Date("2026-12-06T11:00:00Z"),
    });
    await grants.grant(BOB, { role: "owner", scope: ROOT });
    clock.at = new Date("2026-12-06T12:00:00.000Z");
    await grants.grant(ADA, { role: "auditor", scope: ACME });
    expect((await grants.list()).items.map((held) => held.principal)).toEqual([BOB, ADA]);
  });

  it("pages every kept grant in write order by its own cursor", async () => {
    const { grants } = setUp();
    await grants.grant(ADA, { role: "owner", scope: ROOT });
    await grants.grant(BOB, { role: "manager", scope: ACME });
    await grants.grant(BOB, { role: "clerk", scope: RIYADH });
    const first = await grants.list({ limit: 2 });
    expect(first.items.map((held) => [held.principal, held.role])).toEqual([
      [ADA, "owner"],
      [BOB, "manager"],
    ]);
    // The first page names the next; narrowed here, since the port's cursor is optional and never `undefined`.
    const cursor = first.nextCursor;
    if (cursor === null) throw new Error("the first page of three grants names no next page");
    const second = await grants.list({ limit: 2, cursor });
    expect(second.items.map((held) => held.role)).toEqual(["clerk"]);
    expect(second.nextCursor).toBeNull();
    expect((await grants.list()).items).toHaveLength(3);
  });

  it("refuses a page size outside 1 to 100 and a cursor it did not give", async () => {
    const { grants } = setUp();
    await expect(grants.list({ limit: 0 })).rejects.toThrow(RangeError);
    await expect(grants.list({ limit: 101 })).rejects.toThrow(RangeError);
    await expect(grants.list({ cursor: "rgr_01j9z3k4m5n6p7q8r9s0t1v2w1" })).rejects.toThrow(
      /not one this list gave/,
    );
  });

  it("revokes a held grant once", async () => {
    const { grants } = setUp();
    await grants.grant(ADA, { role: "owner", scope: ACME });
    expect(await grants.revoke(ADA, "owner", ACME)).toBe(true);
    expect(await grants.revoke(ADA, "owner", ACME)).toBe(false);
    expect(await grants.held(ADA)).toEqual([]);
  });

  it("refuses a malformed grant before keeping anything", async () => {
    const { grants } = setUp();
    await expect(grants.grant(ADA, { role: "", scope: ROOT })).rejects.toThrow(TypeError);
    await expect(
      grants.grant(ADA, { role: "owner", scope: { id: "scp_1", path: "platform" } }),
    ).rejects.toThrow(/public id/);
    await expect(
      grants.grant(ADA, { role: "owner", scope: { id: ROOT.id, path: "platform.*" } }),
    ).rejects.toThrow(/scope path/);
    await expect(
      grants.grant(ADA, { role: "owner", scope: ROOT, expiresAt: new Date("never") }),
    ).rejects.toThrow(/valid date/);
    await expect(grants.revoke(ADA, "x".repeat(128), ROOT)).rejects.toThrow(TypeError);
    expect((await grants.list()).items).toEqual([]);
  });
});
