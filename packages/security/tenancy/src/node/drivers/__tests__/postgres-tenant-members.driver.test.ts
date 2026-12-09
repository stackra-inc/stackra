/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresTenantMembersDriver`: it is the `TenantMembers` driver; outside a tenant's call every
 *          method refuses with `tenant_required` and touches no service; pages default to 20, refuse a size outside 1 to
 *          100 and a cursor this list did not give; an invitation takes the configured lifetime from the clock and
 *          the outside-member rule refuses before anything is written; a role change passes the owner role and the
 *          same rule; remove and revoke pass through.
 * Boundary: test only; the services are recording fakes and the clock is fixed, so no database runs. Row security and
 *           the last-owner lock are proven in `tenant-members-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 3); ADR 0140.
 */
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import { Clock, type PublicId } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { TenantMembersConfig } from "#config/tenant-members.config";
import { TenantMembers } from "#contracts/ports/tenant-members.port";
import { ExternalRoleNotAllowedError } from "#core/errors/external-role-not-allowed.error";
import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { PostgresTenantMembersDriver } from "#node/drivers/postgres-tenant-members.driver";
import type { InvitationService } from "#node/services/invitation.service";
import type { MembershipService } from "#node/services/membership.service";

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const MEMBER = "mbr_01j9z3k4m5n6p7q8r9s0t1v2m1" as PublicId<"mbr">;
// A well-formed id: the driver reads a cursor only in Crockford's base32, which has no "i", "l", "o" or "u".
const INVITE = "inv_01j9z3k4m5n6p7q8r9s0t1v2n1" as PublicId<"inv">;
const NOW = new Date("2026-12-06T10:00:00.000Z");

/** A clock stopped at `NOW`. */
class FixedClockDriver extends Driver(Clock) {
  /** Always `NOW`. */
  now(): Date {
    return new Date(NOW);
  }
}

/** The driver over recording services, with outside-member roles `parent`. */
function setUp() {
  const memberships = {
    pageOf: vi.fn(async () => ({ items: [], nextCursor: null })),
    changeRole: vi.fn(
      async (
        _id: string,
        _role: string,
        _owner: string,
        check: (kind: "internal" | "external") => void,
      ) => check("internal"),
    ),
    end: vi.fn(async () => undefined),
  };
  const invitations = {
    send: vi.fn(async () => INVITE),
    pageOf: vi.fn(async () => ({ items: [], nextCursor: null, hasMore: false })),
    revoke: vi.fn(async () => undefined),
  };
  const rules = buildConfig(TenantMembersConfig, {
    values: { externalRoles: ["parent"], invitationDays: 3 },
  });
  const driver = new PostgresTenantMembersDriver(
    memberships as unknown as MembershipService,
    invitations as unknown as InvitationService,
    rules,
    new FixedClockDriver(),
  );
  return { memberships, invitations, driver };
}

/** Runs `work` as `TENANT`'s call. */
const inTenant = <T>(work: () => Promise<T>): Promise<T> => ACTIVE_TENANT.run(TENANT, work);

describe(PostgresTenantMembersDriver, () => {
  it("is a TenantMembers driver", () => {
    expect(setUp().driver).toBeInstanceOf(TenantMembers);
  });

  it("refuses every method outside a tenant's call, touching no service", async () => {
    const { memberships, invitations, driver } = setUp();
    const calls = [
      () => driver.list({}),
      () => driver.invite({ email: "a@example.com", role: "staff", kind: "internal" }),
      () => driver.invitations({}),
      () => driver.revokeInvitation(INVITE),
      () => driver.changeRole({ membershipId: MEMBER, role: "admin" }),
      () => driver.remove(MEMBER),
    ];
    for (const call of calls) {
      const refused = await call().catch((error: unknown) => error);
      expect(isRefusal(refused, TenantRequiredError)).toBe(true);
    }
    for (const fake of [...Object.values(memberships), ...Object.values(invitations)])
      expect(fake).not.toHaveBeenCalled();
  });

  it("pages members by 20 by default and passes the filters and the cursor", async () => {
    const { memberships, driver } = setUp();
    await inTenant(() => driver.list({ search: "adm", kind: "internal" }));
    await inTenant(() => driver.list({ cursor: MEMBER, limit: 100 }));
    expect(memberships.pageOf.mock.calls).toEqual([
      [{ search: "adm", kind: "internal", cursor: undefined, limit: 20 }],
      [{ search: undefined, kind: undefined, cursor: MEMBER, limit: 100 }],
    ]);
  });

  it.each([[0], [101], [2.5]])("refuses a page of %d rows", async (limit) => {
    const { memberships, driver } = setUp();
    await expect(inTenant(() => driver.list({ limit }))).rejects.toThrow(/1 to 100 rows/);
    expect(memberships.pageOf).not.toHaveBeenCalled();
  });

  it("refuses a cursor this list did not give", async () => {
    const { driver } = setUp();
    await expect(inTenant(() => driver.list({ cursor: "12" }))).rejects.toThrow(/cursor/);
    await expect(inTenant(() => driver.invitations({ cursor: MEMBER }))).rejects.toThrow(/cursor/);
  });

  it("sends an invitation that lasts the configured days, with the address trimmed", async () => {
    const { invitations, driver } = setUp();
    await expect(
      inTenant(() =>
        driver.invite({ email: " ada@example.com ", role: "parent", kind: "external" }),
      ),
    ).resolves.toEqual({ invitationId: INVITE });
    expect(invitations.send).toHaveBeenCalledWith(
      { email: "ada@example.com", role: "parent", kind: "external" },
      new Date("2026-12-09T10:00:00.000Z"),
    );
  });

  it("refuses an invitation to a role the kind may not hold before anything is written", async () => {
    const { invitations, driver } = setUp();
    const refused = await inTenant(() =>
      driver.invite({ email: "ada@example.com", role: "admin", kind: "external" }),
    ).catch((error: unknown) => error);
    expect(isRefusal(refused, ExternalRoleNotAllowedError)).toBe(true);
    expect(invitations.send).not.toHaveBeenCalled();
  });

  it("reads invitations as they stand now", async () => {
    const { invitations, driver } = setUp();
    await inTenant(() => driver.invitations({ cursor: INVITE, limit: 5 }));
    expect(invitations.pageOf).toHaveBeenCalledWith({ cursor: INVITE, limit: 5, now: NOW });
  });

  it("changes a role with the owner role and the outside-member rule", async () => {
    const { memberships, driver } = setUp();
    await inTenant(() => driver.changeRole({ membershipId: MEMBER, role: "admin" }));
    expect(memberships.changeRole).toHaveBeenCalledWith(
      MEMBER,
      "admin",
      "owner",
      expect.any(Function),
    );
    const refused = await inTenant(() =>
      driver.changeRole({ membershipId: MEMBER, role: "parent" }),
    ).catch((error: unknown) => error);
    expect(isRefusal(refused, ExternalRoleNotAllowedError)).toBe(true);
  });

  it("passes remove and revoke through", async () => {
    const { memberships, invitations, driver } = setUp();
    await inTenant(() => driver.remove(MEMBER));
    await inTenant(() => driver.revokeInvitation(INVITE));
    expect(memberships.end).toHaveBeenCalledWith(MEMBER, "owner");
    expect(invitations.revoke).toHaveBeenCalledWith(INVITE);
  });
});
