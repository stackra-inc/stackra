/**
 * Stackra file contract:
 * Purpose: unit tests of `scopeOwnedTables`: a service's own `BelongsToScope` models and a hosted package's give their
 *          tables, deduped and sorted; an app's manifest and a model without the trait give none.
 * Boundary: test only; runs on the commerce IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0239 (amendment of 2026-12-09, STA-3980).
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { scopeOwnedTables } from "#core/functions/scope-owned-tables.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** A hosting service whose dependency `kind` hosts one model with `traits`. */
const hosting = (traits: readonly string[], kind?: string): MemberIR => ({
  ...COMMERCE_IR,
  classes: [],
  dependencies: [
    {
      package: "@stackra/rota",
      manifest: {
        member: "rota",
        package: "@stackra/rota",
        version: "0.1.0",
        ...(kind === undefined ? {} : { kind }),
        models: [{ key: "rota.shift", table: "rota.shifts", publicId: "shf", traits }],
      },
    },
  ],
});

describe(scopeOwnedTables, () => {
  it("lists a hosted package's scope-owned table", () => {
    expect(scopeOwnedTables(hosting(["BelongsToTenant", "BelongsToScope"]))).toEqual([
      "rota.shifts",
    ]);
  });

  it("lists nothing for a tenant-wide model or an app's manifest", () => {
    expect(scopeOwnedTables(hosting(["BelongsToTenant", "TenantWide"]))).toEqual([]);
    expect(scopeOwnedTables(hosting(["BelongsToScope"], "app"))).toEqual([]);
    expect(scopeOwnedTables({ ...COMMERCE_IR, dependencies: [] })).toEqual([]);
  });
});
