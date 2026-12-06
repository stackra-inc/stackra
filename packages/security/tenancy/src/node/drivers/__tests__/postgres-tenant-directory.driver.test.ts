/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresTenantDirectoryDriver`: it is the `TenantDirectory` driver; list, the operations
 *          tenant and the mark pass to `TenantRegistryService`; create trims the name, keeps the parent and the
 *          operator, and refuses an empty or over-long name or an empty operator before the registry is called.
 * Boundary: test only; the registry is a recording fake, so no database runs. Row security is proven in
 *           `tenant-directory-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 2).
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { TenantDirectory } from "#core/ports/tenant-directory.port";
import { PostgresTenantDirectoryDriver } from "#node/drivers/postgres-tenant-directory.driver";
import type { TenantRegistryService } from "#node/services/tenant-registry.service";

const ACME = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const RECORD = Object.freeze({ id: ACME, name: "Acme", createdAt: new Date(0) });

/** The driver over a recording registry. */
function setUp() {
  const registry = {
    listAll: vi.fn(async () => [RECORD]),
    open: vi.fn(async () => RECORD),
    operations: vi.fn(async () => ACME),
    markOperations: vi.fn(async () => undefined),
  };
  const driver = new PostgresTenantDirectoryDriver(registry as unknown as TenantRegistryService);
  return { registry, driver };
}

describe(PostgresTenantDirectoryDriver, () => {
  it("is a TenantDirectory driver", () => {
    expect(setUp().driver).toBeInstanceOf(TenantDirectory);
  });

  it("passes list, the operations tenant and the mark to the registry", async () => {
    const { registry, driver } = setUp();
    await expect(driver.list("ada")).resolves.toEqual([RECORD]);
    await expect(driver.operationsTenant()).resolves.toBe(ACME);
    await driver.markOperations(ACME);
    expect(registry.markOperations).toHaveBeenCalledWith(ACME);
  });

  it("creates with the trimmed name, the parent and the operator", async () => {
    const { registry, driver } = setUp();
    const parent = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2p1", path: "platform.app" } as const;
    await expect(driver.create({ name: "  Acme  ", parent }, "ada")).resolves.toBe(RECORD);
    expect(registry.open).toHaveBeenCalledWith({ name: "Acme", parent }, "ada");
  });

  it.each([[""], ["   "], ["x".repeat(201)]])(
    "refuses the name %j before the registry is called",
    async (name) => {
      const { registry, driver } = setUp();
      await expect(driver.create({ name }, "ada")).rejects.toThrow(/1 to 200 characters/);
      expect(registry.open).not.toHaveBeenCalled();
    },
  );

  it("refuses a create with no operator", async () => {
    const { registry, driver } = setUp();
    await expect(driver.create({ name: "Acme" }, " ")).rejects.toThrow(/operator's behalf/);
    expect(registry.open).not.toHaveBeenCalled();
  });
});
