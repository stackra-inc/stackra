/**
 * Stackra file contract:
 * Purpose: unit tests of `tenantDataKeyAdditionalData`: the domain, tenant, key id and root label joined by the unit
 *          separator, so two different triples never give the same bytes.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendment of 2026-12-08).
 */
import { describe, expect, it } from "@stackra/testing";

import { tenantDataKeyAdditionalData } from "#core/functions/tenant-data-key-additional-data.function";

describe(tenantDataKeyAdditionalData, () => {
  it("binds the domain, the tenant, the key id and the root label", () => {
    const text = new TextDecoder().decode(tenantDataKeyAdditionalData("scp_a", "k1", "r2"));
    expect(text.split("\u001F")).toEqual([
      "stackra.tenancy.tenant-data-key.v1",
      "scp_a",
      "k1",
      "r2",
    ]);
    expect(tenantDataKeyAdditionalData("scp_a", "k12", "r1")).not.toEqual(
      tenantDataKeyAdditionalData("scp_ak", "1", "2r1"),
    );
  });
});
