/**
 * Stackra file contract:
 * Purpose: unit tests of `ogLocale`: a bare language takes its share-target territory (`en_US`, `ar_AR`) or its own
 *          code in capitals, a region is kept, and a string that is no language code is refused.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0301 (decision 7); STA-3788.
 */
import { describe, expect, it } from "@stackra/testing";

import { ogLocale } from "#core/functions/og-locale.function";

describe("ogLocale", () => {
  it("gives a bare language its territory", () => {
    expect(ogLocale("en")).toBe("en_US");
    expect(ogLocale("ar")).toBe("ar_AR");
    expect(ogLocale("fr")).toBe("fr_FR");
  });

  it("keeps a region", () => {
    expect(ogLocale("ar-SA")).toBe("ar_SA");
    expect(ogLocale("en_gb")).toBe("en_GB");
  });

  it("refuses a string that is no language code", () => {
    expect(() => ogLocale("english")).toThrow(TypeError);
    expect(() => ogLocale("")).toThrow(TypeError);
  });
});
