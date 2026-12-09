/**
 * Stackra file contract:
 * Purpose: unit tests of `subtreeProbeLines` and `scopeOwnedTables`: a `BelongsToScope` model, own or hosted, gives the
 *          generated isolation test a subtree case over its table, and `emitIsolationTest` imports the helper only
 *          then; a service with no scope-owned model gets no case and its import unchanged.
 * Boundary: test only; runs on the commerce IR fixture.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0239 (amendment of 2026-12-09, STA-3980).
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { emitIsolationTest } from "#core/functions/emit-isolation-test.function";
import { scopeOwnedTables } from "#core/functions/scope-owned-tables.function";
import { subtreeProbeLines } from "#core/functions/subtree-probe-lines.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** The commerce service with every model tenant-owned, plus `extra` traits. */
const withTraits = (...extra: readonly string[]): MemberIR => ({
  ...COMMERCE_IR,
  packages: ["@stackra/database", "@stackra/tenancy", "@stackra/testing"],
  classes: COMMERCE_IR.classes.map((declared) =>
    declared.kind === "model"
      ? {
          ...declared,
          traits: [
            ...declared.traits,
            { name: "BelongsToTenant", args: [] },
            ...extra.map((name) => ({ name, args: [] })),
          ],
        }
      : declared,
  ),
});

describe("subtreeProbeLines", () => {
  it("probes every scope-owned table, own and hosted", () => {
    const ir: MemberIR = {
      ...withTraits("BelongsToScope"),
      dependencies: [
        {
          package: "@stackra/rota",
          manifest: {
            member: "rota",
            package: "@stackra/rota",
            version: "0.1.0",
            models: [
              {
                key: "rota.shift",
                table: "rota.shifts",
                publicId: "shf",
                traits: ["BelongsToScope"],
              },
            ],
          },
        },
      ],
    };
    const tables = scopeOwnedTables(ir);
    expect(tables).toContain("rota.shifts");
    expect(tables.some((table) => table.startsWith("orders."))).toBe(true);
    const test = emitIsolationTest(ir) ?? "";
    expect(test).toContain(
      'import { assertSubtreeIsolation, tenantIsolationOptions } from "@stackra/tenancy/testing";',
    );
    expect(test).toContain(`it("narrows every scope-owned table to the call's subtree"`);
    expect(test).toContain('      "rota.shifts",');
  });

  it("adds nothing for a service whose models are tenant-wide", () => {
    const ir = withTraits("TenantWide");
    expect(subtreeProbeLines(ir)).toEqual([]);
    const test = emitIsolationTest(ir) ?? "";
    expect(test).toContain('import { tenantIsolationOptions } from "@stackra/tenancy/testing";');
    expect(test).not.toContain("assertSubtreeIsolation");
  });
});
