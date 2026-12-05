/**
 * Stackra file contract:
 * Purpose: `TenantInviteInput`, the shape of an invitation the `TenantMembers` port sends (`invite`): the email, the
 *          role code and the member kind. `MembersPage` validates its invite form with it (`useSchemaForm`), and
 *          `MemoryTenantMembersDriver` refuses what breaks it, as the OS action behind the port does.
 * Boundary: a shape class; it registers its schema (`TENANT_INVITE_INPUT_SCHEMA`) when the module loads, until gen
 *           writes the package's `#stackra/schemas` registration (STA-339). Its decorators and field types publish the
 *           same rules the registered schema enforces and the OS's `CreateInvitationInput` holds (review M3): the
 *           email's 3 to 254 characters and pattern (written out here, since gen reads the literal), the role's 1 to 64
 *           characters and the `TenantMemberKind` values; a test holds the manifest entry equal to the schema. The
 *           tenant is the call's, so it holds no tenant id.
 * Runtime: isomorphic
 * Governing contract: STA-3298; ADR 0294 (decisions 4 and 26); ADR 0055 (forms); ADR 0208 (memberships).
 */
import { registerSchemas, Schema, Str } from "@stackra/validation";

import { TENANT_INVITE_INPUT_SCHEMA } from "#contracts/constants/tenant-invite-input-schema.constant";
import type { TenantMemberKind } from "#contracts/enums/tenant-member-kind.enum";

/**
 * One invitation to the active tenant.
 *
 * @example
 * const form = useSchemaForm(TenantInviteInput, { defaultValues: { email: "", role: "staff", kind: "internal" } });
 */
export class TenantInviteInput extends Schema {
  /** The address to invite: one `@`, no spaces, a dot in the domain (`TENANT_INVITE_EMAIL_PATTERN`). */
  @Str({
    min: 3,
    max: 254,
    pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  })
  email!: string;

  /** The role code the member holds once the invitation is accepted. */
  @Str({
    min: 1,
    max: 64,
  })
  role!: string;

  /** Internal (staff) or external (a portal member). */
  kind!: TenantMemberKind;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[TenantInviteInput, TENANT_INVITE_INPUT_SCHEMA]]);
