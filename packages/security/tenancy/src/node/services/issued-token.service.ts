/**
 * Stackra file contract:
 * Purpose: `IssuedTokenService`, the module service over `IssuedToken`, for the `postgres` driver of `TenantTokens`:
 *          records a token's hash in the session's tenant, looks one hash up before any tenant is known, and forgets
 *          one.
 * Boundary: a `CrudService<IssuedToken>`, so `record` and `forget` run in the caller's transaction and tenant session
 *           under row-level security: a tenant writes and deletes only its own rows, and the tenant column is the
 *           session's (`BelongsToTenant`), never input. `lookup` is the one read that runs before a tenant is set: it
 *           calls the system function `tenancy.find_tenant_token`, which answers the tenant and purpose of the one
 *           presented hash and never a list (ADR 0239 amendment, gap A). It checks no argument: the driver does.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 6, second slice); ADR 0239 (decision 1; amendment, gap A); ADR 0160 (raw SQL
 *                     in a module service method); ADR 0105 as amended by ADR 0294.
 */
import type { PublicId } from "@stackra/contracts";
import { CrudService } from "@stackra/database";

import type { TenantToken } from "#core/types/tenant-token.type";
import type { IssuedToken } from "#node/models/issued-token.model";

/**
 * The issued tenant tokens.
 *
 * @example
 * const token = await tokens.lookup(hash); // { tenantId, purpose } or undefined
 */
export class IssuedTokenService extends CrudService<IssuedToken> {
  /** Records `hash` for `purpose` in the session's tenant; a hash already recorded is refused by its key. */
  async record(hash: string, purpose: string): Promise<void> {
    await this.insert({ tokenHash: hash, purpose } as never);
  }

  /** The tenant and purpose recorded under `hash`, in any session, or `undefined`. */
  async lookup(hash: string): Promise<TenantToken | undefined> {
    // raw-sql: the pre-tenant lookup is a system function call (ADR 0239 amendment, gap A); no typed read reaches it
    const [row] = (await this.em().execute(
      'select "tenant_id", "purpose" from "tenancy"."find_tenant_token"(?)',
      [hash],
    )) as readonly { readonly tenant_id: string; readonly purpose: string }[];
    return row === undefined
      ? undefined
      : Object.freeze({ tenantId: row.tenant_id as PublicId<"scp">, purpose: row.purpose });
  }

  /** Forgets `hash` when the session's tenant recorded it; any other is left as it is. */
  async forget(hash: string): Promise<void> {
    await this.deleteWhere({ tokenHash: hash } as never);
  }
}
