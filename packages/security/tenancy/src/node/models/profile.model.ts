/**
 * Stackra file contract:
 * Purpose: `Profile`, a tenant's profile as the `postgres` driver of `TenantProfile` keeps it: the handle and market
 *          fixed at sign-up, the names, the logos, the starting locale and the time zone.
 * Boundary: data and indexes. Key `tenancy.profile`, table `tenancy.profiles`, public ids `tpf_…`. Tenant-owned through
 *           `BelongsToTenant` with the forced equality policy, so a tenant reads and changes only its own profile and a
 *           session with no tenant sees none. One profile per tenant. Rows are added through
 *           `ProfileService.establish` at sign-up; `handle` and `market` never change after it.
 * Runtime: node
 * Governing contract: ADR 0541 (decision 3, second slice); ADR 0260 (client ports); ADR 0321 and 0323 d1
 *                     (`BelongsToTenant`); ADR 0239 (equality on `tenant_id`); ADR 0294 (decisions 4 and 20).
 */
import { HasPublicId, Index, Model, Timestamps } from "@stackra/model";

import { BelongsToTenant } from "#node/traits/belongs-to-tenant.trait";

/** One tenant's profile. Traits add `id`, `tenantId` and the timestamps. */
@Index(["tenantId"], { unique: true })
export class Profile extends Model.with(HasPublicId("tpf"), BelongsToTenant, Timestamps) {
  /** The tenant's handle, fixed at sign-up. */
  handle!: string;

  /** The name people see. */
  name!: string;

  /** The registered name, when it differs or is known. */
  legalName: string | null = null;

  /** The logo for the light colour scheme, as an image URL. */
  logoLight: string | null = null;

  /** The logo for the dark colour scheme, as an image URL. */
  logoDark: string | null = null;

  /** The market the tenant is placed in, fixed at sign-up. */
  market!: string;

  /** The BCP 47 locale the tenant's people start in, such as `ar-SA`. */
  defaultLocale!: string;

  /** The IANA time zone, such as `Asia/Riyadh`. */
  timeZone!: string;
}
