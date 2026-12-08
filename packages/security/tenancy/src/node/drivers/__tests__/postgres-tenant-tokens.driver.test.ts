/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresTenantTokensDriver`: it is the `TenantTokens` driver; save records the hash and
 *          purpose in the running tenant, refuses a malformed hash or purpose, refuses outside a tenant's call
 *          (`tenant_required`) and refuses a token for another tenant (`tenant_scope_mismatch`), each before anything
 *          is written; find looks a well-formed hash up in any session and answers `undefined` for a malformed one
 *          without a read; delete refuses outside a tenant's call and ignores a malformed hash.
 * Boundary: test only; the service is a recording fake, so no database runs. Row security and the system function
 *           are proven in `tenant-tokens-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 6, second slice); ADR 0239 (amendment, gap A).
 */
import type { PublicId } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { TenantScopeMismatchError } from "#core/errors/tenant-scope-mismatch.error";
import { TenantTokens } from "#core/ports/tenant-tokens.port";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { PostgresTenantTokensDriver } from "#node/drivers/postgres-tenant-tokens.driver";
import type { IssuedTokenService } from "#node/services/issued-token.service";

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const OTHER = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;
const HASH = "a".repeat(64);

/** The driver over a recording service. */
function setUp() {
  const tokens = {
    record: vi.fn(async () => undefined),
    lookup: vi.fn(async () => ({ tenantId: TENANT, purpose: "calendar.feed" })),
    forget: vi.fn(async () => undefined),
  };
  const driver = new PostgresTenantTokensDriver(tokens as unknown as IssuedTokenService);
  return { tokens, driver };
}

/** Runs `work` as `TENANT`'s call. */
const inTenant = <T>(work: () => Promise<T>): Promise<T> => ACTIVE_TENANT.run(TENANT, work);

describe(PostgresTenantTokensDriver, () => {
  it("is a TenantTokens driver", () => {
    expect(setUp().driver).toBeInstanceOf(TenantTokens);
  });

  it("records the hash and purpose in the running tenant", async () => {
    const { tokens, driver } = setUp();
    await inTenant(() => driver.save(HASH, { tenantId: TENANT, purpose: "calendar.feed" }));
    expect(tokens.record).toHaveBeenCalledWith(HASH, "calendar.feed");
  });

  it.each([["A".repeat(64)], ["a".repeat(63)], ["g".repeat(64)]])(
    "refuses the hash %s before anything is written",
    async (hash) => {
      const { tokens, driver } = setUp();
      await expect(
        inTenant(() => driver.save(hash, { tenantId: TENANT, purpose: "calendar.feed" })),
      ).rejects.toThrow(/SHA-256/);
      expect(tokens.record).not.toHaveBeenCalled();
    },
  );

  it.each([[""], ["x".repeat(64)]])("refuses the purpose %j", async (purpose) => {
    const { tokens, driver } = setUp();
    await expect(inTenant(() => driver.save(HASH, { tenantId: TENANT, purpose }))).rejects.toThrow(
      /1 to 63 characters/,
    );
    expect(tokens.record).not.toHaveBeenCalled();
  });

  it("refuses a save outside a tenant's call", async () => {
    const { tokens, driver } = setUp();
    const refused = await driver
      .save(HASH, { tenantId: TENANT, purpose: "calendar.feed" })
      .catch((error: unknown) => error);
    expect(isRefusal(refused, TenantRequiredError)).toBe(true);
    expect(tokens.record).not.toHaveBeenCalled();
  });

  it("refuses a token for another tenant", async () => {
    const { tokens, driver } = setUp();
    const refused = await inTenant(() =>
      driver.save(HASH, { tenantId: OTHER, purpose: "calendar.feed" }),
    ).catch((error: unknown) => error);
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(tokens.record).not.toHaveBeenCalled();
  });

  it("looks a hash up in any session, and a malformed one not at all", async () => {
    const { tokens, driver } = setUp();
    await expect(driver.find(HASH)).resolves.toEqual({
      tenantId: TENANT,
      purpose: "calendar.feed",
    });
    await expect(driver.find("ttk_not_a_hash")).resolves.toBeUndefined();
    expect(tokens.lookup).toHaveBeenCalledTimes(1);
  });

  it("forgets a hash in the running tenant, refuses outside one and ignores a malformed one", async () => {
    const { tokens, driver } = setUp();
    await inTenant(() => driver.delete(HASH));
    await inTenant(() => driver.delete("nope"));
    expect(tokens.forget.mock.calls).toEqual([[HASH]]);
    const refused = await driver.delete(HASH).catch((error: unknown) => error);
    expect(isRefusal(refused, TenantRequiredError)).toBe(true);
  });
});
