/**
 * Stackra file contract:
 * Purpose: `ListedPackage`: what `listedPackage` returns: a listed package and its scope, the scope's read rule
 *          narrowed to the ones the caller accepted (STA-3826).
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3, 11 and 13).
 */
import type { PackageRow } from "#src/interfaces/package-row.interface";
import type { ScopeRow } from "#src/interfaces/scope-row.interface";

/** A listed package and its scope, as `listedPackage` returns them, the read rule narrowed to the accepted ones. */
export interface ListedPackage<R extends ScopeRow["read_rule"] = ScopeRow["read_rule"]> {
  /** The package's row. */
  readonly pkg: PackageRow;
  /** The row of the scope the package belongs to, its read rule narrowed to the accepted ones. */
  readonly scope: ScopeRow & { readonly read_rule: R };
}
