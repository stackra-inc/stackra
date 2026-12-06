/**
 * Stackra file contract:
 * Purpose: unit tests of `tenantLabelOf`: a name folds to one valid path label with its suffix (accents dropped,
 *          runs of other characters one `_`, at most 40 before the suffix), a name with no Latin letter becomes
 *          `tenant`, the random suffix is six base32 characters, and a malformed suffix is refused.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decision 2); ADR 0327 (decision 3).
 */
import { isScopePath } from "@stackra/scope";
import { describe, expect, it } from "@stackra/testing";

import { tenantLabelOf } from "#core/functions/tenant-label-of.function";

describe(tenantLabelOf, () => {
  it.each([
    ["Acme", "acme_k3f9q2"],
    ["Acme Café & Co.", "acme_cafe_co_k3f9q2"],
    ["  --Globex--  ", "globex_k3f9q2"],
    ["أكاديمية الرياض", "tenant_k3f9q2"],
    ["", "tenant_k3f9q2"],
  ])("folds %j to %j", (name, label) => {
    expect(tenantLabelOf(name, "k3f9q2")).toBe(label);
  });

  it("keeps at most 40 characters before the suffix, never ending the stem on _", () => {
    const label = tenantLabelOf(`${"a".repeat(39)} b c`, "x1");
    expect(label).toBe(`${"a".repeat(39)}_x1`);
    expect(label.length).toBeLessThanOrEqual(63);
  });

  it("gives every name one valid path label with a random six-character suffix", () => {
    const label = tenantLabelOf("Acme");
    expect(label).toMatch(/^acme_[0-9a-hjkmnp-tv-z]{6}$/);
    expect(isScopePath(label) && !label.includes(".")).toBe(true);
    expect(tenantLabelOf("Acme")).not.toBe(label);
  });

  it("refuses a suffix that is not 1 to 22 of a-z and 0-9", () => {
    expect(() => tenantLabelOf("Acme", "")).toThrow(RangeError);
    expect(() => tenantLabelOf("Acme", "A_1")).toThrow(RangeError);
  });
});
