/**
 * Stackra file contract:
 * Purpose: `PackageRow`: A `packages` row.
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 3).
 */

/** A `packages` row. */
export interface PackageRow {
  /** The full package name, `@scope/name`. */
  readonly name: string;
  /** The scope the package belongs to. */
  readonly scope: string;
  /** The Stackra kind the package declared at its first publish. */
  readonly kind: string;
  /** When the package was first published, as an ISO 8601 timestamp. */
  readonly created_at: string;
  /** When the package last changed, as an ISO 8601 timestamp. */
  readonly modified_at: string;
  /**
   * The package's revision (migration 0018): D1 triggers bump it in the transaction of every version write,
   * deprecation change and dist-tag change, and it is part of the KV packument key, so a cached packument is never
   * older than D1.
   */
  readonly rev: number;
}
