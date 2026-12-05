/**
 * Stackra file contract:
 * Purpose: `TENANT_INVITE_EMAIL_PATTERN`, an email address as the OS's `CreateInvitationInput` accepts one: one `@`, no
 *          spaces, a dot in the domain. The runtime schema checks it, and `TenantInviteInput`'s `@Str` publishes the
 *          same pattern, written out there because gen reads the decorator's literal (a test holds the two equal).
 * Boundary: a pattern only; no length rule (3 to 254 characters is the schema's and the decorator's).
 * Runtime: isomorphic
 * Governing contract: STA-3298 (review M3); OS `memberships.invitation.create@1`.
 */

/** One `@`, no spaces, a dot in the domain. */
export const TENANT_INVITE_EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
