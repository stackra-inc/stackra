/**
 * Stackra file contract:
 * Purpose: `TenantRootKeyring`, every root key version the root key secret holds (ADR 0188, amendment of 2026-12-08):
 *          the current one, which wraps every new data key and every re-wrap, and each version by its label, which
 *          opens what it wrapped until the sweep has re-wrapped it under the current one.
 * Boundary: a type only; built by `importTenantRootKeys` from the secret's value.
 * Runtime: isomorphic
 * Governing contract: ADR 0188 (amendment of 2026-12-08).
 */
import type { TenantRootKey } from "#core/types/tenant-root-key.type";

/** The root key versions of one secret value. */
export interface TenantRootKeyring {
  /** The highest version: it wraps new keys and re-wraps old ones. */
  readonly current: TenantRootKey;
  /** Every version by its label (`r1`, `r2`), the current one included. */
  readonly versions: ReadonlyMap<string, TenantRootKey>;
}
