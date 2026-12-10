/**
 * Stackra file contract:
 * Purpose: `IssuedToken`, one tenant token as the `postgres` driver of `TenantTokens` keeps it: the token's hash and the
 *          purpose it was issued for.
 * Boundary: data and indexes. Key `tenancy.issued_token`, table `tenancy.issued_tokens`, public ids `ttn_…`.
 *           Tenant-owned through `BelongsToTenant` with the forced equality policy: a tenant lists, issues and revokes
 *           only its own tokens, and a session with no tenant sees none. The anonymous lookup reads one hash through
 *           the system function `tenancy.find_tenant_token`, never this table. The token itself is never stored, so a
 *           leaked row opens nothing. A hash is unique.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 6, second slice); ADR 0239 (decision 1; amendment, gap A); ADR 0098 (the
 *                     tenant from the verified credential); ADR 0294 (decisions 4 and 20); ADR 0147 (amendment
 *                     2026-12-09, STA-3957: the hash is opted out of classification with its reason).
 */
import { HasPublicId, Index, Model, Timestamps } from "@stackra/model";
import { Unclassified } from "@stackra/validation";

import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** One issued tenant token, by hash. Traits add `id`, `tenantId` and the timestamps. */
@Index(["tokenHash"], { unique: true })
export class IssuedToken extends Model.with(HasPublicId("ttn"), BelongsToTenant, Timestamps) {
  /** The SHA-256 of the token, lowercase hex; the token itself is never stored. */
  @Unclassified(
    "the SHA-256 of a 256-bit random token: it cannot be replayed or reversed, and the token is never stored",
  )
  tokenHash!: string;

  /** What the token opens, a caller's code (`calendar.feed`); it resolves for this purpose only. */
  purpose!: string;
}
