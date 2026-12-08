/**
 * Stackra file contract:
 * Purpose: `TenantDataKeyWrapService`, the module service over `TenantDataKeyWrap`: lists a tenant's re-wraps oldest
 *          first and appends one, for the `postgres` driver of `TenantDataKeyStore` (ADR 0188, amendment of
 *          2026-12-08).
 * Boundary: a `CrudService<TenantDataKeyWrap>`, so every read and write runs in the caller's transaction and tenant
 *           session under row-level security: another tenant's wraps are invisible. The append runs in a savepoint, so
 *           a concurrent re-wrap of the same key by the same root version (`UniqueViolation`) answers `false` without
 *           failing the caller's transaction. The tenant column is the session's (`BelongsToTenant`), never input.
 * Runtime: node
 * Governing contract: ADR 0188 (amendment of 2026-12-08); ADR 0239; ADR 0105 as amended by ADR 0294.
 */
import type { PublicId } from "@stackra/contracts";
import { CrudService, UniqueViolation } from "@stackra/database";

import type { DataKeyWrap } from "#contracts/types/data-key-wrap.type";
import { wrappedByOf } from "#core/functions/wrapped-by-of.function";
import { TenantDataKeyWrap } from "#node/models/tenant-data-key-wrap.model";

/** A key id (`k<version>`) and a root label (`r<version>`), as the key rows and the wrapped forms write them. */
const KEY_ID = /^k[1-9][0-9]{0,8}$/u;
const ROOT_LABEL = /^r[1-9][0-9]{0,3}$/u;

/**
 * A tenant's re-wrapped data keys.
 * @example
 * const wraps = await service.listOf(tenantId);
 */
export class TenantDataKeyWrapService extends CrudService<TenantDataKeyWrap> {
  /**
   * The tenant's re-wraps, oldest first (by public id, a UUIDv7); the session's row-level security shows its own only,
   * and the filter on the tenant says so again.
   */
  async listOf(tenantId: PublicId<"scp">): Promise<readonly DataKeyWrap[]> {
    const rows = await this.find({ tenantId } as never, { orderBy: { id: "asc" } } as never);
    return rows.map((row) =>
      Object.freeze({ id: row.keyId, wrappedBy: row.wrappedBy, wrapped: row.wrapped }),
    );
  }

  /**
   * Appends the re-wrap `wrap`.
   *
   * @returns `false` when the tenant already has a wrapping of that key by that root version.
   * @throws RangeError when the key id is not `k<version>`, the root label not `r<version>`, or the wrapped form not an
   *         `sk1` form of that label.
   */
  async append(wrap: DataKeyWrap): Promise<boolean> {
    if (!KEY_ID.test(wrap.id))
      throw new RangeError(`A tenant data key id is k<version>, got ${wrap.id}`);
    if (!ROOT_LABEL.test(wrap.wrappedBy))
      throw new RangeError(`A root key label is r<version>, got ${wrap.wrappedBy}`);
    // the label column is what the unique index keys on, and the label inside the form is what opens it: they agree
    if (wrappedByOf(wrap.wrapped) !== wrap.wrappedBy)
      throw new RangeError(
        `A re-wrap of ${wrap.id} by ${wrap.wrappedBy} must be an sk1 form wrapped by ${wrap.wrappedBy}`,
      );
    try {
      await this.em().transactional(async (em) => {
        em.create(TenantDataKeyWrap, {
          keyId: wrap.id,
          wrappedBy: wrap.wrappedBy,
          wrapped: wrap.wrapped,
        } as never);
        await em.flush();
      });
      return true;
    } catch (error) {
      if (error instanceof UniqueViolation) return false;
      throw error;
    }
  }
}
