/**
 * Stackra file contract:
 * Purpose: `MemberKind`, whether a tenant member is staff (`internal`) or an outside member on a portal role
 *          (`external`), as the `postgres` driver of `TenantMembers` stores it on a membership and an invitation.
 * Boundary: an `Enum.of` value plus the type of the same name. Codes are stored on the rows, so a code never changes;
 *           the codes equal the `kind` union of the `TenantMembers` port, so a port value is a `MemberKind`.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 3); ADR 0208 (memberships); ADR 0294 (decision 16); ADR 0231 (snake_case
 *                     codes).
 */
import { Enum } from "@stackra/contracts";

/** The kinds of tenant member. */
export const MemberKind = Enum.of({
  /** Staff of the tenant. */
  Internal: "internal",
  /** An outside member on a portal role. */
  External: "external",
});

/** One of the codes above. */
export type MemberKind = Enum.Value<typeof MemberKind>;
