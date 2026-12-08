/**
 * Stackra file contract:
 * Purpose: `GrantPage`, one page of a `RoleGrants` driver's grant list (`list`): the grants on it and the cursor of the
 *          next page, so the memory and the Postgres drivers answer the same shape.
 * Boundary: type only. The cursor is opaque to the caller: the memory driver's is a write-order place, the Postgres
 *           driver's the last row's id; `null` on the last page.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 7.3); ADR 0208 (decision 2).
 */
import type { HeldGrant } from "#contracts/types/held-grant.type";

/** One page of a grant list. */
export type GrantPage = {
  /** The grants on this page, in the driver's list order. */
  readonly items: readonly HeldGrant[];
  /** The cursor to pass for the next page; `null` when this page is the last. */
  readonly nextCursor: string | null;
};
