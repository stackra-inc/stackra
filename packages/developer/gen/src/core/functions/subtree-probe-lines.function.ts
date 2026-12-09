/**
 * Stackra file contract:
 * Purpose: `subtreeProbeLines(ir)`, the subtree case of a service's generated isolation test (STA-3980): one `it` that
 *          runs `assertSubtreeIsolation` from `@stackra/tenancy/testing` over the tables of every `BelongsToScope`
 *          model the service owns or hosts, so a scope-owned table without the restrictive `pol_<table>_scope_path`
 *          policy fails the integration tier. No line for a service with no such model.
 * Boundary: pure; `emitIsolationTest` splices the lines into its `describe` and adds the import (kept apart from the
 *           emitter so its other cases change independently). The tables are `scopeOwnedTables`'.
 * Runtime: isomorphic
 * Governing contract: ADR 0239 (amendment of 2026-12-09, STA-3980: subtree isolation, guarded by the generated test);
 *                     ADR 0347 (decision 5).
 */
import { scopeOwnedTables } from "#core/functions/scope-owned-tables.function";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The `it` lines of the subtree probe, or none when the service owns no scope-owned table.
 *
 * @example
 * subtreeProbeLines(rotaIr); // ['  it("narrows every scope-owned table to the call\'s subtree", async () => {', ...]
 */
export function subtreeProbeLines(ir: MemberIR): readonly string[] {
  const tables = scopeOwnedTables(ir);
  if (tables.length === 0) return [];
  return [
    "",
    `  it("narrows every scope-owned table to the call's subtree", async () => {`,
    "    await assertSubtreeIsolation(postgres.database, [",
    ...tables.map((table) => `      ${JSON.stringify(table)},`),
    "    ]);",
    "  });",
  ];
}
