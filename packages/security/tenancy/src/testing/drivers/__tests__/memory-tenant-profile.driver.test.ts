/**
 * Stackra file contract:
 * Purpose: proves `MemoryTenantProfileDriver` is a `TenantProfile`, rejects a read before a profile is set, merges
 *          only the fields an update names, and refuses with `input_invalid` and its `fieldErrors` an update whose
 *          sent fields break `TenantProfileInput` (an empty name, language or time zone, a malformed tag, an unknown
 *          zone), leaving the profile as it was (STA-3298).
 * Boundary: unit tier; the driver alone.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0263; STA-3298; ADR 0140.
 */
import type { PublicId } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { TenantProfile } from "#contracts/ports/tenant-profile.port";
import type { TenantProfileView } from "#contracts/types/tenant-profile-view.type";
import { MemoryTenantProfileDriver } from "#testing/drivers/memory-tenant-profile.driver";

const ACME: TenantProfileView = {
  tenantId: "scp_01j9z3k4m5n6p7q8r9s0t1v2wa" as PublicId<"scp">,
  handle: "acme",
  name: "Acme",
  legalName: null,
  logo: { light: null, dark: null },
  market: "sa",
  defaultLocale: "ar-SA",
  timeZone: "Asia/Riyadh",
  createdAt: new Date("2026-01-01T00:00:00Z"),
};

describe("MemoryTenantProfileDriver", () => {
  it("is a TenantProfile and rejects a read before a profile is set", async () => {
    const profile = new MemoryTenantProfileDriver();
    expect(profile).toBeInstanceOf(TenantProfile);
    await expect(profile.get()).rejects.toThrow();
  });

  it("merges only the named fields and records the update", async () => {
    const profile = new MemoryTenantProfileDriver().set(ACME);
    const next = await profile.update({ name: "Acme Academy", legalName: undefined });
    expect(next).toEqual({ ...ACME, name: "Acme Academy" });
    expect(await profile.get()).toEqual(next);
    expect(profile.updates).toEqual([{ name: "Acme Academy", legalName: undefined }]);
  });

  it.each([
    [{ name: "" }, "name"],
    [{ name: "   " }, "name"],
    [{ defaultLocale: "" }, "defaultLocale"],
    [{ defaultLocale: "not a tag!" }, "defaultLocale"],
    [{ timeZone: "" }, "timeZone"],
    [{ timeZone: "Mars/Olympus_Mons" }, "timeZone"],
    [{ legalName: "x".repeat(201) }, "legalName"],
  ])("refuses %o with input_invalid on %s and keeps the profile", async (fields, path) => {
    const profile = new MemoryTenantProfileDriver().set(ACME);
    const refusal = await profile.update(fields).then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(refusal).toMatchObject({ code: "input_invalid" });
    expect(Object.keys((refusal as { fieldErrors: object }).fieldErrors)).toEqual([path]);
    expect(await profile.get()).toEqual(ACME);
  });

  it("accepts a valid update, trimmed, and an empty legal name", async () => {
    const profile = new MemoryTenantProfileDriver().set(ACME);
    const next = await profile.update({ name: " Acme Academy ", legalName: "", timeZone: "UTC" });
    expect(next).toMatchObject({ name: "Acme Academy", legalName: "", timeZone: "UTC" });
  });
});
