/**
 * Stackra file contract:
 * Purpose: `StoreListing`, the parts of a scope's store listing the seller check reads: the seller and the copyright
 *          holder.
 * Boundary: type only; `StoreListingSource` answers it from the store (App Store Connect, the Play Console) or from
 *           the listing data the scope keeps.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decision 6: "the listing names the member as seller and copyright holder").
 */

/**
 * Null fields are unknown, and an unknown seller fails the check.
 *
 * @example
 * const listing: StoreListing = { seller: "Acme Ltd", copyrightHolder: "© 2026 Acme Ltd" };
 */
export type StoreListing = {
  /** The seller the store shows. */
  readonly seller: string | null;
  /** The copyright line. */
  readonly copyrightHolder: string | null;
};
