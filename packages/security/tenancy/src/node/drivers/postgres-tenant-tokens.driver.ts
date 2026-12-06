/**
 * Stackra file contract:
 * Purpose: `PostgresTenantTokensDriver`, the `postgres` driver of `TenantTokens`: tenant tokens by hash in
 *          `tenancy.issued_tokens`, through `IssuedTokenService`.
 * Boundary: `save` and `delete` act on the running call's tenant only: outside one they refuse (`tenant_required`), and
 *           a token for another tenant is refused (`tenant_scope_mismatch`) before any write; row security keeps a
 *           delete to the tenant's own rows besides. `find` runs in any session, before a tenant is known, through the
 *           system function; it answers one hash, never a list. A hash is 64 lowercase hex characters: `save` refuses
 *           another, `find` answers `undefined` and `delete` does nothing. A purpose is 1 to 63 characters.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 6, second slice); ADR 0239 (decision 1; amendment, gap A); ADR 0098 (the
 *                     tenant from the verified credential); OS scheduling-calendar SPEC gap 2.
 */
import { Driver } from "@stackra/container";

import { TenantScopeMismatchError } from "#core/errors/tenant-scope-mismatch.error";
import { TenantTokens } from "#core/ports/tenant-tokens.port";
import type { TenantToken } from "#core/types/tenant-token.type";
import { runningTenant } from "#node/functions/running-tenant.function";
import type { IssuedTokenService } from "#node/services/issued-token.service";

/** A SHA-256, lowercase hex. */
const HASH = /^[0-9a-f]{64}$/;

/** The longest purpose. */
const PURPOSE_MAX = 63;

/**
 * Tenant tokens in Postgres.
 * @example
 * await tenancy.withTenant(actor, () => new TenantTokenService(store).issue(tenantId, "calendar.feed"));
 */
export class PostgresTenantTokensDriver extends Driver(TenantTokens) {
  /** The token rows. */
  private readonly tokens: IssuedTokenService;

  /**
   * @param tokens - the model service over `tenancy.issued_tokens`.
   */
  constructor(tokens: IssuedTokenService) {
    super();
    this.tokens = tokens;
  }

  /**
   * Records `token` under `hash` in the running call's tenant (`TenantTokens.save`).
   * @throws RangeError when the hash or the purpose is malformed.
   * @throws TenantRequiredError outside a tenant's call.
   * @throws TenantScopeMismatchError when the token is for another tenant.
   */
  async save(hash: string, token: TenantToken): Promise<void> {
    if (!HASH.test(hash)) throw new RangeError("A token hash is a SHA-256 in lowercase hex");
    if (token.purpose === "" || token.purpose.length > PURPOSE_MAX)
      throw new RangeError(`A token's purpose is 1 to ${PURPOSE_MAX} characters`);
    if (token.tenantId !== runningTenant()) throw TenantScopeMismatchError.create();
    await this.tokens.record(hash, token.purpose);
  }

  /** The token under `hash`, in any session, or `undefined` (`TenantTokens.find`). */
  async find(hash: string): Promise<TenantToken | undefined> {
    return HASH.test(hash) ? this.tokens.lookup(hash) : undefined;
  }

  /**
   * Forgets the running call's tenant's token under `hash` (`TenantTokens.delete`).
   * @throws TenantRequiredError outside a tenant's call.
   */
  async delete(hash: string): Promise<void> {
    runningTenant();
    if (HASH.test(hash)) await this.tokens.forget(hash);
  }
}
