/**
 * Stackra file contract:
 * Purpose: `ownsScopedRows`, whether a service owns scope-owned (tenant) rows: an own model carries an owner trait
 *          (`SCOPE_OWNER_TRAITS`, or extends an own model that does), or a package it hosts records a model that does
 *          (its manifest's `models`). Those rows sit under forced row-level security, so every call that touches them
 *          must run in the caller's isolation transaction (`CallIsolation`).
 * Boundary: pure; reads the IR only. A package or an app owns none here: a package's rows are its host service's.
 * Runtime: isomorphic
 * Governing contract: ADR 0239 (decision 1); ADR 0495 (decisions 1 to 3); STA-2807.
 */
import { SCOPE_OWNER_TRAITS } from "#core/constants/scope-owner-traits.constant";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * Whether `ir` is a service that owns tenant rows, itself or through a package it hosts.
 *
 * @param ir - the member read by discovery.
 * @example
 * ownsScopedRows(notesServiceIr); // true: `Note` is `Model.with(BelongsToTenant)`
 */
export function ownsScopedRows(ir: MemberIR): boolean {
  if (ir.layout !== "service") return false;
  const models = ir.classes.filter((declared) => declared.kind === "model");
  const owned = (declared: DeclaredClass, seen: ReadonlySet<string>): boolean => {
    if (declared.traits.some((trait) => SCOPE_OWNER_TRAITS.includes(trait.name))) return true;
    const base = declared.base;
    if (base === undefined || !base.own || seen.has(base.name)) return false;
    const parent = models.find((model) => model.name === base.name);
    return parent !== undefined && owned(parent, new Set([...seen, declared.name]));
  };
  return (
    models.some((declared) => owned(declared, new Set())) ||
    ir.dependencies.some(
      ({ manifest }) =>
        manifest.kind !== "app" &&
        (manifest.models ?? []).some((model) =>
          model.traits.some((trait) => SCOPE_OWNER_TRAITS.includes(trait)),
        ),
    )
  );
}
