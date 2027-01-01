/**
 * Stackra file contract:
 * Purpose: unit tests of `trustedLicenceTime` and `trustedLicenceStanding` (STA-3976 F9): the mark only moves forward
 *          on the local clock; a clock set back is judged at the mark and reported beyond the tolerance; the file's
 *          `issued` is a floor; a verified time resets the mark, also backwards; an expired licence stays expired on a
 *          clock set back, and an active one shows `grace` while the clock is set back; a bad tolerance or `now` is a
 *          RangeError; `licenceStanding` treats a time before `issued` as `issued`.
 * Boundary: test only; an in-memory `LicenceClockStore`, the time passed in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269; ADR 0178 (decision 4, amendment 2026-12-09).
 */
import { Duration } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { LicenceStanding } from "#core/enums/licence-standing.enum";
import { licenceStanding } from "#core/functions/licence-standing.function";
import { trustedLicenceStanding } from "#core/functions/trusted-licence-standing.function";
import { trustedLicenceTime } from "#core/functions/trusted-licence-time.function";
import type { LicenceClockStore } from "#core/types/licence-clock-store.type";

const TOLERANCE = Duration.seconds(300);
const GRACE = Duration.days(14);
const EXPIRY = new Date("2027-01-01T00:00:00.000Z");
const ISSUED = new Date("2026-12-01T00:00:00.000Z");
const licence = { status: "ACTIVE", expiry: EXPIRY, fileExpiry: undefined, issued: ISSUED };

/** A store that keeps the mark in memory and counts its writes. */
function memoryStore(
  initial?: Date,
): LicenceClockStore & { mark: Date | undefined; writes: number } {
  return {
    mark: initial,
    writes: 0,
    read() {
      return this.mark;
    },
    write(at) {
      this.mark = at;
      this.writes += 1;
    },
  };
}

const at = (iso: string) => new Date(iso);

describe("trustedLicenceTime", () => {
  it("writes the local time as the first mark and moves it forward", async () => {
    const store = memoryStore();
    const first = await trustedLicenceTime(store, {
      now: at("2026-12-10T00:00:00Z"),
      tolerance: TOLERANCE,
    });
    expect(first).toEqual({ at: at("2026-12-10T00:00:00Z"), rolledBack: false });
    await trustedLicenceTime(store, { now: at("2026-12-11T00:00:00Z"), tolerance: TOLERANCE });
    expect(store.mark).toEqual(at("2026-12-11T00:00:00Z"));
    expect(store.writes).toBe(2);
  });

  it("judges a clock set back at the mark and reports it beyond the tolerance", async () => {
    const store = memoryStore(at("2027-01-20T00:00:00Z"));
    const trusted = await trustedLicenceTime(store, {
      now: at("2026-12-20T00:00:00Z"),
      tolerance: TOLERANCE,
    });
    expect(trusted).toEqual({ at: at("2027-01-20T00:00:00Z"), rolledBack: true });
    expect(store.mark).toEqual(at("2027-01-20T00:00:00Z"));
    expect(store.writes).toBe(0);
  });

  it("forgives skew within the tolerance", async () => {
    const store = memoryStore(at("2026-12-20T00:04:00Z"));
    const trusted = await trustedLicenceTime(store, {
      now: at("2026-12-20T00:00:00Z"),
      tolerance: TOLERANCE,
    });
    expect(trusted.rolledBack).toBe(false);
    expect(trusted.at).toEqual(at("2026-12-20T00:04:00Z"));
  });

  it("takes the file's issued time as a floor when no mark exists", async () => {
    const trusted = await trustedLicenceTime(memoryStore(), {
      now: at("2026-01-01T00:00:00Z"),
      tolerance: TOLERANCE,
      licence,
    });
    expect(trusted).toEqual({ at: ISSUED, rolledBack: true });
  });

  it("resets the mark to a verified time, also backwards", async () => {
    const store = memoryStore(at("2030-01-01T00:00:00Z"));
    const trusted = await trustedLicenceTime(store, {
      now: at("2026-12-20T00:00:00Z"),
      tolerance: TOLERANCE,
      verifiedAt: at("2026-12-20T00:01:00Z"),
    });
    expect(trusted).toEqual({ at: at("2026-12-20T00:01:00Z"), rolledBack: false });
    expect(store.mark).toEqual(at("2026-12-20T00:01:00Z"));
  });

  it("refuses a negative tolerance and an invalid now", async () => {
    await expect(
      trustedLicenceTime(memoryStore(), { now: new Date(), tolerance: "P-1D" as Duration }),
    ).rejects.toThrow(RangeError);
    await expect(
      trustedLicenceTime(memoryStore(), { now: new Date(Number.NaN), tolerance: TOLERANCE }),
    ).rejects.toThrow(RangeError);
  });
});

describe("trustedLicenceStanding", () => {
  it("keeps an expired licence expired on a clock set back", async () => {
    const store = memoryStore(at("2027-02-01T00:00:00Z"));
    const trusted = await trustedLicenceTime(store, {
      now: at("2026-12-20T00:00:00Z"),
      tolerance: TOLERANCE,
    });
    expect(licenceStanding(licence, GRACE, at("2026-12-20T00:00:00Z"))).toBe(
      LicenceStanding.Active,
    );
    expect(trustedLicenceStanding(licence, GRACE, trusted)).toBe(LicenceStanding.ReadOnly);
  });

  it("shows grace, not active, while the clock is set back before expiry", () => {
    const trusted = { at: at("2026-12-20T00:00:00Z"), rolledBack: true };
    expect(trustedLicenceStanding(licence, GRACE, trusted)).toBe(LicenceStanding.Grace);
    expect(trustedLicenceStanding(licence, GRACE, { ...trusted, rolledBack: false })).toBe(
      LicenceStanding.Active,
    );
  });
});

describe("licenceStanding with issued", () => {
  it("treats a time before the file was issued as the issue time", () => {
    const issuedAfterExpiry = { ...licence, issued: at("2027-01-20T00:00:00Z") };
    expect(licenceStanding(issuedAfterExpiry, GRACE, at("2026-06-01T00:00:00Z"))).toBe(
      LicenceStanding.ReadOnly,
    );
  });
});
