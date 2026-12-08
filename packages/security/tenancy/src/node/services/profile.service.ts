/**
 * Stackra file contract:
 * Purpose: `ProfileService`, the module service over `Profile`, for the `postgres` driver of `TenantProfile`: reads the
 *          session's tenant profile, establishes it at sign-up and changes its editable fields.
 * Boundary: a `CrudService<Profile>`, so every read and write runs in the caller's transaction and tenant session under
 *           row-level security: another tenant's profile is invisible, and a session with no tenant sees none. The
 *           tenant column is the session's (`BelongsToTenant`), never input. It checks no field: the driver validates
 *           a change and sign-up validates its draft. `handle` and `market` are set once, by `establish`.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 3, second slice); ADR 0260 (client ports); ADR 0239; ADR 0105 as amended by
 *                     ADR 0294.
 */
import type { PublicId } from "@stackra/contracts";
import { CrudService } from "@stackra/database";

import type { TenantProfileView } from "#contracts/types/tenant-profile-view.type";
import type { Profile } from "#node/models/profile.model";
import type { ProfileChanges } from "#node/types/profile-changes.type";

/** The port's view of one row. */
const viewOf = (row: Profile): TenantProfileView =>
  Object.freeze({
    tenantId: row.tenantId as PublicId<"scp">,
    handle: row.handle,
    name: row.name,
    legalName: row.legalName,
    logo: Object.freeze({ light: row.logoLight, dark: row.logoDark }),
    market: row.market,
    defaultLocale: row.defaultLocale,
    timeZone: row.timeZone,
    createdAt: row.createdAt,
  });

/**
 * A tenant's profile.
 *
 * @example
 * const profile = await profiles.current();
 */
export class ProfileService extends CrudService<Profile> {
  /**
   * The session's tenant profile.
   *
   * @throws NotFoundError when the tenant has no profile, or the session no tenant.
   */
  async current(): Promise<TenantProfileView> {
    return viewOf(await this.findOneOrFail({} as never));
  }

  /** Establishes the session's tenant profile at sign-up; a second one for the tenant is refused by its key. */
  async establish(draft: {
    readonly handle: string;
    readonly name: string;
    readonly legalName?: string | null;
    readonly logoLight?: string | null;
    readonly logoDark?: string | null;
    readonly market: string;
    readonly defaultLocale: string;
    readonly timeZone: string;
  }): Promise<TenantProfileView> {
    return viewOf(await this.insert(draft as never));
  }

  /**
   * Applies `changes` to the session's tenant profile and answers it as it now is.
   *
   * @throws NotFoundError when the tenant has no profile, or the session no tenant.
   */
  async change(changes: ProfileChanges): Promise<TenantProfileView> {
    return viewOf(await this.update({} as never, changes as never));
  }
}
