/**
 * Stackra file contract:
 * Purpose: `TenantInviteInput`, the shape of an invitation the `TenantMembers` port sends (`invite`): the email, the
 *          role code and the member kind. `MembersPage` validates its invite form with it (`useSchemaForm`), and
 *          `MemoryTenantMembersDriver` refuses what breaks it, as the OS action behind the port does.
 * Boundary: a shape class; it registers its schema (`TENANT_INVITE_INPUT_SCHEMA`) when the module loads, until gen
 *           writes the package's `#stackra/schemas` registration (STA-339). The tenant is the call's, so it holds no
 *           tenant id.
 * Runtime: isomorphic
 * Governing contract: STA-3298; ADR 0294 (decisions 4 and 26); ADR 0055 (forms); ADR 0208 (memberships).
 */
import { Field, registerSchemas, Schema, Str } from "@stackra/validation";
import { z } from "zod";

import { TENANT_INVITE_INPUT_SCHEMA } from "#contracts/constants/tenant-invite-input-schema.constant";

/**
 * One invitation to the active tenant.
 *
 * @example
 * const form = useSchemaForm(TenantInviteInput, { defaultValues: { email: "", role: "staff", kind: "internal" } });
 */
export class TenantInviteInput extends Schema {
  /** The address to invite. */
  @Str({
    min: 1,
    max: 254,
  })
  email!: string;

  /** The role code the member holds once the invitation is accepted. */
  @Str({
    min: 1,
    max: 64,
  })
  role!: string;

  /** Internal (staff) or external (a portal member). */
  // reason: the two-value literal union `TenantMember["kind"]` and the port's `invite` publish, which ships no enum
  @Field(z.enum(["internal", "external"]))
  kind!: "internal" | "external";
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[TenantInviteInput, TENANT_INVITE_INPUT_SCHEMA]]);
