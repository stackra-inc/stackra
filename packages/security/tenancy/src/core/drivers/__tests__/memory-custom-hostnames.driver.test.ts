/**
 * Stackra file contract:
 * Purpose: unit tests of `MemoryCustomHostnamesDriver` (STA-3549): a created hostname waits for ownership with its
 *          ownership and certificate records; creating it again for the same scope answers the same one, and another
 *          scope is refused with `CustomHostnameTakenError` as Cloudflare refuses it; `settle`
 *          moves it, and an active one keeps no records; delete removes it and deleting a missing one succeeds; a
 *          malformed host name is refused as the Cloudflare driver refuses it.
 * Boundary: test only; process memory, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0276; STA-3549.
 */
import { describe, expect, it } from "@stackra/testing";

import { MemoryCustomHostnamesDriver } from "#core/drivers/memory-custom-hostnames.driver";
import { CustomHostnameState } from "#core/enums/custom-hostname-state.enum";
import { CustomHostnameInvalidError } from "#core/errors/custom-hostname-invalid.error";
import { CustomHostnameTakenError } from "#core/errors/custom-hostname-taken.error";

const scopeId = "scp_01ja0000000000000000000001";

describe("MemoryCustomHostnamesDriver", () => {
  it("creates a hostname that waits for ownership, once per scope and name", async () => {
    const hostnames = new MemoryCustomHostnamesDriver();

    const created = await hostnames.create({ hostname: "shop.acme.example", scopeId });
    const again = await hostnames.create({ hostname: "shop.acme.example", scopeId });

    expect(again).toBe(created);
    expect(created).toMatchObject({
      hostname: "shop.acme.example",
      scopeId,
      state: CustomHostnameState.PendingOwnership,
    });
    expect(created.records.map((record) => record.purpose)).toEqual(["ownership", "certificate"]);
    expect(await hostnames.get(created.id)).toBe(created);
  });

  it("refuses a host name another scope holds", async () => {
    const hostnames = new MemoryCustomHostnamesDriver();
    await hostnames.create({ hostname: "shop.acme.example", scopeId });

    await expect(
      hostnames.create({
        hostname: "shop.acme.example",
        scopeId: "scp_01ja0000000000000000000002",
      }),
    ).rejects.toBeInstanceOf(CustomHostnameTakenError);
  });

  it("settles a hostname, and an active one keeps no records", async () => {
    const hostnames = new MemoryCustomHostnamesDriver();
    const { id } = await hostnames.create({ hostname: "shop.acme.example", scopeId });

    hostnames.settle(id, CustomHostnameState.PendingCertificate);
    expect((await hostnames.get(id))?.records).toHaveLength(2);

    hostnames
      .settle(id, CustomHostnameState.Active)
      .settle("mem_missing", CustomHostnameState.Failed);
    expect(await hostnames.get(id)).toMatchObject({
      state: CustomHostnameState.Active,
      records: [],
    });
  });

  it("removes a hostname, and removing a missing one succeeds", async () => {
    const hostnames = new MemoryCustomHostnamesDriver();
    const { id } = await hostnames.create({ hostname: "shop.acme.example", scopeId });

    await hostnames.remove(id);
    await hostnames.remove(id);

    expect(await hostnames.get(id)).toBeUndefined();
  });

  it("refuses a malformed host name", async () => {
    await expect(
      new MemoryCustomHostnamesDriver().create({ hostname: "Shop.Acme", scopeId }),
    ).rejects.toBeInstanceOf(CustomHostnameInvalidError);
  });
});
