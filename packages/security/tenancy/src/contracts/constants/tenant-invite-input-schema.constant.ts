/**
 * Stackra file contract:
 * Purpose: `TENANT_INVITE_INPUT_SCHEMA`, the zod schema of an invitation (`TenantInviteInput`): an email address (3 to
 *          254 characters, one `@`, a dot in the domain, trimmed), a role code (1 to 64 characters, trimmed) and the
 *          member kind (`internal` or `external`). The rules are the ones the OS action behind the port
 *          (`memberships.invitation.create@1`, `CreateInvitationInput`) enforces, so the form refuses what the server
 *          would refuse, before the call.
 * Boundary: isomorphic data, no I/O. The messages are plain English fallbacks; `MembersPage` shows the host's own
 *           words (`labels.required`, `labels.emailInvalid`) in their place when the host gives them.
 * Runtime: isomorphic
 * Governing contract: STA-3298 (the invite form validates through a schema handle); ADR 0055 (forms: zod validation);
 *                     ADR 0208 (memberships); OS ADR 0010 (external members).
 */
import { z } from "zod";

/** An email address as the OS's `CreateInvitationInput` accepts one: one `@`, no spaces, a dot in the domain. */
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** What an invitation carries. */
export const TENANT_INVITE_INPUT_SCHEMA = z.object({
  // Empty is told apart from malformed, so the form can say "required" for the one and "not an address" for the other.
  email: z
    .string()
    .trim()
    .min(1, "Enter an email address")
    .max(254, "Enter a valid email address")
    .regex(EMAIL, "Enter a valid email address"),
  role: z.string().trim().min(1, "Choose a role").max(64, "Choose a role"),
  kind: z.enum(["internal", "external"]),
});
