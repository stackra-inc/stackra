/**
 * Stackra file contract:
 * Purpose: `scopeOwnedTables(ir)`, the tables of every `BelongsToScope` model a service owns or hosts (STA-3980): its
 *          own models' tables (`tableName`) and its hosted packages' (`models[].table` of their manifests), deduped
 *          and sorted, which the generated isolation test's subtree case probes.
 * Boundary: pure; reads the IR only. An app's manifest hosts no model here.
 * Runtime: isomorphic
 * Governing contract: ADR 0239 (amendment of 2026-12-09, STA-3980: subtree isolation, guarded by the generated test).
 */
import { tableName } from "#core/functions/table-name.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** The trait name the reader records for a scope-owned model. */
const SCOPE_TRAIT = "BelongsToScope";

/**
 * The scope-owned tables of `ir`, sorted.
 *
 * @example
 * scopeOwnedTables(rotaIr); // ["rota.shifts"]
 */
export function scopeOwnedTables(ir: MemberIR): readonly string[] {
  const own = ir.classes
    .filter(
      (declared) =>
        declared.kind === "model" && declared.traits.some((trait) => trait.name === SCOPE_TRAIT),
    )
    .map((declared) => tableName(declared.module, declared.name));
  const hosted = ir.dependencies.flatMap(({ manifest }) =>
    manifest.kind === "app"
      ? []
      : (manifest.models ?? [])
          .filter((model) => model.traits.includes(SCOPE_TRAIT))
          .map((model) => model.table),
  );
  return [...new Set([...own, ...hosted])].toSorted();
}
