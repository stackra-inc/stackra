/**
 * Stackra file contract:
 * Purpose: `WfpScriptIds`, the resolved ids of one `cloudflare-wfp` deploy: the app id, the tenant id when the
 *          settings name one, and the script name the template renders from them and the environment.
 * Boundary: a type only. Ids, not secrets. The tenant id is the `scope` field (ADR 0323, R-59).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */

/** The ids of one deploy. */
export interface WfpScriptIds {
  /** The app id (`shop-42`). */
  readonly app: string;

  /**
   * The id of the platform's tenant the app belongs to (`ids.tenant` of the settings), when they name one. Named
   * `scope` here, as code outside @stackra/tenancy names a tenant (ADR 0323, owner decision R-59).
   */
  readonly scope?: string | undefined;

  /** The script name in the dispatch namespace (`shop-42-production`). */
  readonly script: string;
}
