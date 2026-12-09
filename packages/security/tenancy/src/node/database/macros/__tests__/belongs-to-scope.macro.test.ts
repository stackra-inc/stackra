/**
 * Stackra file contract:
 * Purpose: unit tests of `BelongsToScopeMacro`: installed as `t.belongsToScope`, the bare call writes a commented NOT NULL
 *          `scope_path ltree` with its GiST index, defaulting to `app.scope_path`, and beside the tenant equality the
 *          restrictive policy `pol_<table>_scope_path` over `app.scope_paths`, which does not narrow a session with
 *          none set; the expand form adds a nullable column and no policy; the contract form sets NOT NULL and writes
 *          the policy; the invalid combinations are refused.
 * Boundary: test only; pure compilation through @stackra/database, no database.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0239 (amendment of 2026-12-09, STA-3980); ADR 0347 (decisions 2 and 3); ADR 0159
 *                     as amended by ADR 0305.
 */
import { compileMigration, Macro, Migration } from "@stackra/database";
import type { Blueprint, SchemaBuilder } from "@stackra/database";
import { describe, expect, it } from "@stackra/testing";

import { BelongsToScopeMacro } from "#node/database/macros/belongs-to-scope.macro";
import { BelongsToTenantMacro } from "#node/database/macros/belongs-to-tenant.macro";

/** The SQL of a migration that creates (or changes) `shifts` with `t.belongsToScope(options)`. */
function compiled(
  creating: boolean,
  options: Parameters<Blueprint["belongsToScope"]>[0] = {},
): string {
  class ShiftsMigration extends Migration {
    up(schema: SchemaBuilder): void {
      const define = (t: Blueprint) => {
        if (creating) {
          t.hasPublicId("shf");
          t.belongsToTenant();
        }
        t.belongsToScope(options);
      };
      if (creating) schema.create("shifts", define);
      else schema.table("shifts", define);
    }
  }
  return compileMigration(ShiftsMigration, {
    schema: "rota",
    macros: [BelongsToTenantMacro, BelongsToScopeMacro],
  })
    .steps.flatMap((step) => step.sql)
    .join("\n");
}

describe(BelongsToScopeMacro, () => {
  it("is a macro", () => {
    expect(new BelongsToScopeMacro()).toBeInstanceOf(Macro);
  });

  it("writes the NOT NULL path column with its GiST index, filled from the call's scope", () => {
    const sql = compiled(true);
    expect(sql).toContain(
      `"scope_path" ltree default nullif(current_setting('app.scope_path', true), '')::ltree not null`,
    );
    expect(sql).toContain('"idx_shifts_scope_path"');
    expect(sql).toContain("using gist");
    expect(sql).toContain('comment on column "rota"."shifts"."scope_path"');
  });

  it("narrows the tenant policy with a restrictive subtree policy that leaves an unscoped session alone", () => {
    const sql = compiled(true);
    expect(sql).toContain('create policy "pol_shifts_tenant_id" on "rota"."shifts" using');
    const policy = sql.split("\n").find((line) => line.includes('"pol_shifts_scope_path"'));
    expect(policy).toContain("as restrictive");
    expect(policy).toContain("current_setting('app.scope_paths', true)");
    expect(policy).toContain("is null or");
  });

  it("adds a nullable column and no policy in the expand step, and both in the contract step", () => {
    const expand = compiled(false, { expand: true });
    expect(expand).toContain("ltree");
    expect(expand).not.toContain("not null");
    expect(expand).not.toContain("pol_shifts_scope_path");
    const contract = compiled(false, { contract: true });
    expect(contract).toContain("set not null");
    expect(contract).toContain('"pol_shifts_scope_path"');
  });

  it("refuses the invalid combinations", () => {
    expect(() => compiled(false, { contract: true, expand: true })).toThrow(TypeError);
    expect(() => compiled(true, { safeNotNull: true })).toThrow(TypeError);
  });
});
