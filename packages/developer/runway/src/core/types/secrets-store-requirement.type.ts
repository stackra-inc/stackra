/**
 * Stackra file contract:
 * Purpose: `SecretsStoreRequirement`, one Secrets Store secret a Worker member binds: the member key, the binding the
 *          code reads (`OPS_STAFF_EMAILS`), the store secret name the vault must hold (`ops_staff_emails`) and, when
 *          the member's store names differ by environment (STA-3796), the environment that binds it.
 * Boundary: type only; names, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); STA-3698; STA-3796.
 */

/** One store secret a member requires. */
export type SecretsStoreRequirement = {
  /** The `targets.cloudflare-workers.members` key (`platform`). */
  readonly member: string;
  /** The binding the Worker reads (`OPS_STAFF_EMAILS`). */
  readonly binding: string;
  /** The secret's name in the store, and in the vault that syncs into it (`ops_staff_emails`). */
  readonly name: string;
  /**
   * The environment that binds this name (`production`): set when the requirement was resolved for one environment
   * (`--environment`) or the member's names differ by environment; absent when every environment binds it alike.
   */
  readonly environment?: string;
};
