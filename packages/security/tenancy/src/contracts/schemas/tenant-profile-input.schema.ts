/**
 * Stackra file contract:
 * Purpose: `TenantProfileInput`, the shape of the organisation profile's editable fields: the name, the legal name, the
 *          default language and the time zone. `OrganizationPage` validates its profile form with it
 *          (`useSchemaForm`), and `MemoryTenantProfileDriver` refuses an update whose sent fields break it.
 * Boundary: a shape class; it registers its schema (`TENANT_PROFILE_INPUT_SCHEMA`) when the module loads, until gen
 *           writes the package's `#stackra/schemas` registration (STA-339). The handle and market are fixed at
 *           sign-up and the logo is an upload, so none of them is here.
 * Runtime: isomorphic
 * Governing contract: STA-3298; ADR 0294 (decisions 4 and 26); ADR 0055 (forms).
 */
import { registerSchemas, Schema, Str } from "@stackra/validation";

import { TENANT_PROFILE_INPUT_SCHEMA } from "#contracts/constants/tenant-profile-input-schema.constant";

/**
 * The organisation profile's editable fields.
 *
 * @example
 * const form = useSchemaForm(TenantProfileInput, { defaultValues: draftOf(profile) });
 */
export class TenantProfileInput extends Schema {
  /** The name people see. */
  @Str({
    min: 1,
    max: 200,
  })
  name!: string;

  /** The registered name; empty when it is the same or unknown. */
  @Str({ max: 200 })
  legalName!: string;

  /** The BCP 47 language the tenant's people start in, such as `ar-SA`. */
  @Str({ min: 1 })
  defaultLocale!: string;

  /** The IANA time zone, such as `Asia/Riyadh`. */
  @Str({ min: 1 })
  timeZone!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[TenantProfileInput, TENANT_PROFILE_INPUT_SCHEMA]]);
