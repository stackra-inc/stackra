/**
 * Stackra file contract:
 * Purpose: `ScopeKindCountRow`: how many listed items one public scope holds of one kind.
 * Boundary: type only; the row `RegistryStore.scopeKindCounts` reads.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 11 and 12); STA-3774.
 */

/** A count of listed items per scope and kind. */
export interface ScopeKindCountRow {
  /** The scope, such as `@stackra`. */
  readonly scope: string;
  /** The item kind, such as `package` or `skill`. */
  readonly kind: string;
  /** How many listed items of that kind the scope holds. */
  readonly count: number;
}
