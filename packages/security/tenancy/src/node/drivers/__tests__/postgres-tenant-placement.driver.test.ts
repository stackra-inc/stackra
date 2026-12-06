/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresTenantPlacementDriver`: it is the `TenantPlacement` driver; `of` passes a tenant id to
 *          `PlacedTenantService` and answers its placement or `undefined`; a value that is not a tenant id answers
 *          `undefined` without a read.
 * Boundary: test only; the service is a recording fake, so no database runs. Row security is proven in
 *           `tenant-placement-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 2, second slice).
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { TenantPlacement } from "#core/ports/tenant-placement.port";
import { PostgresTenantPlacementDriver } from "#node/drivers/postgres-tenant-placement.driver";
import type { PlacedTenantService } from "#node/services/placed-tenant.service";

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const UNPLACED = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;

/** The driver over a recording service that places `TENANT` only. */
function setUp() {
  const placements = {
    placementOf: vi.fn(async (tenant: PublicId<"scp">) =>
      tenant === TENANT ? { region: "me", cell: "primary" } : undefined,
    ),
  };
  const driver = new PostgresTenantPlacementDriver(placements as unknown as PlacedTenantService);
  return { placements, driver };
}

describe(PostgresTenantPlacementDriver, () => {
  it("is a TenantPlacement driver", () => {
    expect(setUp().driver).toBeInstanceOf(TenantPlacement);
  });

  it("answers a placed tenant's placement and undefined for one without", async () => {
    const { driver } = setUp();
    await expect(driver.of(TENANT)).resolves.toEqual({ region: "me", cell: "primary" });
    await expect(driver.of(UNPLACED)).resolves.toBeUndefined();
  });

  it("answers undefined for a value that is not a tenant id, without a read", async () => {
    const { placements, driver } = setUp();
    await expect(driver.of("usr_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">)).resolves.toBe(
      undefined,
    );
    expect(placements.placementOf).not.toHaveBeenCalled();
  });
});
