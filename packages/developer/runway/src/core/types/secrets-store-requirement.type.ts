/**
 * Stackra file contract:
 * Purpose: `SecretsStoreRequirement`, one Secrets Store secret a Worker member binds: the member key, the binding the
 *          code reads (`OPS_STAFF_EMAILS`) and the store secret name the vault must hold (`ops_staff_emails`).
 * Boundary: type only; names, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); STA-3698.
 */

/** One store secret a member requires. */
export type SecretsStoreRequirement = {
  /** The `targets.cloudflare-workers.members` key (`platform`). */
  readonly member: string;
  /** The binding the Worker reads (`OPS_STAFF_EMAILS`). */
  readonly binding: string;
  /** The secret's name in the store, and in the vault that syncs into it (`ops_staff_emails`). */
  readonly name: string;
};
