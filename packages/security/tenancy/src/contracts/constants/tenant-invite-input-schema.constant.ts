/**
 * Stackra file contract:
 * Purpose: `TENANT_INVITE_INPUT_SCHEMA`, the zod schema of an invitation (`TenantInviteInput`): an email address (3 to
 *          254 characters, one `@`, a dot in the domain, trimmed), a role code (1 to 64 characters, trimmed) and the
 *          member kind (`TenantMemberKind`: `internal` or `external`). The rules are the ones the OS action behind the
 *          port (`memberships.invitation.create@1`, `CreateInvitationInput`) enforces, and the ones
 *          `TenantInviteInput`'s decorators publish, so the form refuses what the server would refuse, before the call.
 * Boundary: isomorphic data, no I/O. Each message is a `tenancy::forms.*` catalogue key (`TENANCY_FORM_MESSAGES`), so
 *           a kit page shows it in the active language; `MembersPage` shows the host's own words
 *           (`labels.required`, `labels.emailInvalid`) in its place when the host gives them.
 * Runtime: isomorphic
 * Governing contract: STA-3298 (review M3, L7); ADR 0055 (forms: zod validation); ADR 0208 (memberships); OS ADR
 *                     0010 (external members).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { TENANCY_FORM_MESSAGES as M } from "#contracts/constants/tenancy-form-messages.constant";
import { TENANT_INVITE_EMAIL_PATTERN } from "#contracts/constants/tenant-invite-email-pattern.constant";
import { TenantMemberKind } from "#contracts/enums/tenant-member-kind.enum";

/** The kinds as zod wants them: a non-empty tuple. */
const KINDS = Enum.values(TenantMemberKind) as [TenantMemberKind, ...TenantMemberKind[]];

/** What an invitation carries. */
export const TENANT_INVITE_INPUT_SCHEMA = z.object({
  // Empty is told apart from malformed, so the form can say "required" for the one and "not an address" for the other.
  email: z
    .string()
    .trim()
    .min(1, M.emailRequired)
    .min(3, M.emailInvalid)
    .max(254, M.emailInvalid)
    .regex(TENANT_INVITE_EMAIL_PATTERN, M.emailInvalid),
  role: z.string().trim().min(1, M.roleRequired).max(64, M.roleTooLong),
  kind: z.enum(KINDS),
});
