/**
 * Stackra file contract:
 * Purpose: `TenantMemberKind`, the two kinds of tenant member an invitation names: `internal` (staff) or `external`
 *          (a portal member), the values of the OS's `MembershipKind` that `memberships.invitation.create@1` takes.
 * Boundary: an `Enum.of` value plus the type of the same name, so `TenantInviteInput`'s published shape (its manifest
 *           entry) carries the two values, as its runtime schema does (STA-3298, review M3).
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (memberships); OS ADR 0010 (external members); STA-3298.
 */
import { Enum } from "@stackra/contracts";

/** The kinds of tenant member. */
export const TenantMemberKind = Enum.of({
  /** Staff of the tenant. */
  Internal: "internal",
  /** An outside member, on a portal role. */
  External: "external",
});

/** One of the kinds above. */
export type TenantMemberKind = Enum.Value<typeof TenantMemberKind>;
