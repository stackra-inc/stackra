/**
 * Stackra file contract:
 * Purpose: `OWN_SUFFIX`, the `.own` permission suffix: a role that holds `<permission>.own` (`tickets.ticket.read.own`)
 *          and not `<permission>` itself may use the permission only on the records its principal owns (`HasOwner`'s
 *          `ownerId`), and its reads of the permission's model are narrowed to those records.
 * Boundary: a constant only. The decision point (`check`, `explain`), the record step (`ctx.authorize`) and the read
 *           filter (`IamVisibilityFilterDriver`) read it; nothing else gives the suffix a meaning.
 * Runtime: isomorphic
 * Governing contract: ADR 0208 (amendment of 2026-12-09, STA-3980: the `.own` suffix); the security-iam-model skill
 *                     (`check` step 2).
 */

/** The suffix a role appends to a permission key to hold it on its principal's own records only. */
export const OWN_SUFFIX = ".own";
