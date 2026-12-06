/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresTenantProfileDriver`: it is the `TenantProfile` driver; outside a tenant's call both
 *          methods refuse with `tenant_required` and touch no service; get passes through; an update trims the name,
 *          clears an empty registered name, splits the logos, stores the canonical locale and keeps a known time zone;
 *          an invalid field is refused before anything is written; a change naming no field reads the profile.
 * Boundary: test only; the service is a recording fake, so no database runs. Row security is proven in
 *           `tenant-profile-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 3 and 6, second slice).
 */
import type { PublicId } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { TenantProfile } from "#contracts/ports/tenant-profile.port";
import type { TenantProfileView } from "#contracts/types/tenant-profile-view.type";
import { TenantRequiredError } from "#core/errors/tenant-required.error";
import { ACTIVE_TENANT } from "#node/constants/active-tenant.constant";
import { PostgresTenantProfileDriver } from "#node/drivers/postgres-tenant-profile.driver";
import type { ProfileService } from "#node/services/profile.service";

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;

const VIEW: TenantProfileView = Object.freeze({
  tenantId: TENANT,
  handle: "acme",
  name: "Acme",
  legalName: null,
  logo: { light: null, dark: null },
  market: "sa",
  defaultLocale: "ar-SA",
  timeZone: "Asia/Riyadh",
  createdAt: new Date(0),
});

/** The driver over a recording service. */
function setUp() {
  const profiles = {
    current: vi.fn(async () => VIEW),
    change: vi.fn(async () => VIEW),
  };
  const driver = new PostgresTenantProfileDriver(profiles as unknown as ProfileService);
  return { profiles, driver };
}

/** Runs `work` as `TENANT`'s call. */
const inTenant = <T>(work: () => Promise<T>): Promise<T> => ACTIVE_TENANT.run(TENANT, work);

describe(PostgresTenantProfileDriver, () => {
  it("is a TenantProfile driver", () => {
    expect(setUp().driver).toBeInstanceOf(TenantProfile);
  });

  it("refuses both methods outside a tenant's call, touching no service", async () => {
    const { profiles, driver } = setUp();
    for (const call of [() => driver.get(), () => driver.update({ name: "Acme" })]) {
      const refused = await call().catch((error: unknown) => error);
      expect(isRefusal(refused, TenantRequiredError)).toBe(true);
    }
    expect(profiles.current).not.toHaveBeenCalled();
    expect(profiles.change).not.toHaveBeenCalled();
  });

  it("reads the profile through the service", async () => {
    const { driver } = setUp();
    await expect(inTenant(() => driver.get())).resolves.toBe(VIEW);
  });

  it("validates and maps each field of an update", async () => {
    const { profiles, driver } = setUp();
    await inTenant(() =>
      driver.update({
        name: "  Acme Academy ",
        legalName: "  ",
        logo: { light: "https://cdn.example.com/light.svg", dark: null },
        defaultLocale: "AR-sa",
        timeZone: "Asia/Riyadh",
      }),
    );
    expect(profiles.change).toHaveBeenCalledWith({
      name: "Acme Academy",
      legalName: null,
      logoLight: "https://cdn.example.com/light.svg",
      logoDark: null,
      defaultLocale: "ar-SA",
      timeZone: "Asia/Riyadh",
    });
  });

  it("passes only the fields an update names", async () => {
    const { profiles, driver } = setUp();
    await inTenant(() => driver.update({ timeZone: "Europe/Rome", name: undefined }));
    expect(profiles.change).toHaveBeenCalledWith({ timeZone: "Europe/Rome" });
  });

  it("reads the profile for an update that names no field", async () => {
    const { profiles, driver } = setUp();
    await expect(inTenant(() => driver.update({}))).resolves.toBe(VIEW);
    expect(profiles.change).not.toHaveBeenCalled();
    expect(profiles.current).toHaveBeenCalledOnce();
  });

  it.each<[string, Parameters<TenantProfile["update"]>[0], RegExp]>([
    ["an empty name", { name: "  " }, /1 to 200 characters/],
    ["a long name", { name: "x".repeat(201) }, /1 to 200 characters/],
    ["a long registered name", { legalName: "x".repeat(201) }, /at most 200/],
    ["a logo that is no URL", { logo: { light: "logo.svg", dark: null } }, /http\(s\) URL/],
    [
      "a logo of another scheme",
      { logo: { light: null, dark: "javascript:alert(1)" } },
      /http\(s\) URL/,
    ],
    [
      "a long logo URL",
      { logo: { light: `https://cdn.example.com/${"x".repeat(2048)}`, dark: null } },
      /http\(s\) URL/,
    ],
    ["a malformed locale", { defaultLocale: "not a locale" }, /./],
    ["an unknown time zone", { timeZone: "Mars/Olympus" }, /./],
  ])("refuses %s before anything is written", async (_case, input, message) => {
    const { profiles, driver } = setUp();
    await expect(inTenant(() => driver.update(input))).rejects.toThrow(message);
    await expect(inTenant(() => driver.update(input))).rejects.toBeInstanceOf(RangeError);
    expect(profiles.change).not.toHaveBeenCalled();
  });
});
