/**
 * Stackra file contract:
 * Purpose: `TenantDataKeyWrap`, one more wrapping of a tenant data key (ADR 0188, amendment of 2026-12-08): after the
 *          `secret` driver's root key rotates, the re-wrap sweep appends each key wrapped again under the new root
 *          version here, beside the key's first wrapping in `tenancy.tenant_data_keys`, so the older root version can
 *          leave the secret without the key row ever being changed.
 * Boundary: data and indexes. Key `tenancy.tenant_data_key_wrap`, table `tenancy.tenant_data_key_wraps`, public ids
 *           `tdw_…`. Tenant-owned through `BelongsToTenant` with the forced equality policy, so another tenant's wraps
 *           are invisible; insert-only by trait and by revoking UPDATE. Unique per (tenant, key id, root version), so
 *           two sweeps at once keep one. Deleting the tenant deletes its rows with its keys (the crypto-shred). The
 *           plaintext key is never stored here.
 * Runtime: node
 * Governing contract: ADR 0188 (decision 2 and its amendments of 2026-11-09 and 2026-12-08); ADR 0321 and 0323 d1
 *                     (`BelongsToTenant`); ADR 0239 (equality on `tenant_id`); ADR 0294 (decisions 4 and 20); ADR 0147
 *                     (amendment 2026-12-09, STA-3957: the ciphertext is opted out of classification with its reason).
 */
import { AppendOnly, HasPublicId, Index, Model } from "@stackra/model";
import { Unclassified } from "@stackra/validation";

import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** One re-wrap of a tenant's data key. */
@Index(["tenantId", "keyId", "wrappedBy"], { unique: true })
export class TenantDataKeyWrap extends Model.with(HasPublicId("tdw"), BelongsToTenant, AppendOnly) {
  /** The data key wrapped by that root version (`sk1.<root>.<nonce>.<ciphertext>`). */
  @Unclassified(
    "a ciphertext under the root key, which lives in the secret store only; sealing it again would need this key",
  )
  wrapped!: string;

  /** The id of the data key it wraps, `k<version>`, as in `tenancy.tenant_data_keys`. */
  keyId!: string;

  /** The label of the root key version that wrapped it, `r<version>`. */
  wrappedBy!: string;
}
