/**
 * Stackra file contract:
 * Purpose: `VaultStoreCopy`, one vault secret a Worker member binds through the Cloudflare Secrets Store in an
 *          environment: the vault name, the store secret name it is copied to (`secretsStoreNamesOf`) and the job
 *          variable that holds the store's id.
 * Boundary: type only; names only. The store id itself is read from the job's environment by the variable's name, at
 *           run time, so the layout stays pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 8); ADR 0525 (amendment of 2026-12-09); STA-3796; STA-3858.
 */

/** A copy from the vault into the Secrets Store. */
export interface VaultStoreCopy {
  /** The Worker member key (`billing`). */
  readonly member: string;
  /** The vault secret, which is also the binding the Worker reads (`STACKRA_VISITOR_SIGNING_KEY`). */
  readonly secret: string;
  /** The store secret name in this environment (`billing_staging_stackra_visitor_signing_key`). */
  readonly storeName: string;
  /** The job variable holding the store's id (`service.secretsStore.storeId`, e.g. `CLOUDFLARE_SECRETS_STORE_ID`). */
  readonly storeIdVariable: string;
}
