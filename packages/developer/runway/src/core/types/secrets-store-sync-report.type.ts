/**
 * Stackra file contract:
 * Purpose: `SecretsStoreSyncReport`, what the vault to Secrets Store sync preflight found: each name that breaks the
 *          store's name rule, and each required store secret the vault lacks (with the member and binding that
 *          need it).
 * Boundary: type only; names, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); STA-3698.
 */
import type { SecretsStoreRequirement } from "#core/types/secrets-store-requirement.type";

/** The preflight's findings; the sync may run only when `ok`. */
export type SecretsStoreSyncReport = {
  /** True when no name is invalid and no required secret is missing. */
  readonly ok: boolean;
  /** Every name (from the vault or the runway) that breaks `SECRETS_STORE_NAME_PATTERN`, sorted, each once. */
  readonly invalid: readonly string[];
  /** Every required store secret the vault does not hold, sorted by name then member. */
  readonly missing: readonly SecretsStoreRequirement[];
};
