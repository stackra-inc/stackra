/**
 * Stackra file contract:
 * Purpose: `StoreListingSource`, the port the seller check reads a scope's store listing through.
 * Boundary: a port. The shipped driver (`UnknownStoreListingSourceDriver`) answers `null` (no listing known), so the
 *           seller check fails closed until a host binds a driver over its listing data or the store APIs.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decision 6); STA-3702 (listing tooling); STA-3735.
 */
import { Port } from "@stackra/contracts";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { StoreListing } from "#contracts/types/store-listing.type";

/**
 * One listing per scope and store.
 *
 * @example
 * export class AscStoreListingSourceDriver extends Driver(StoreListingSource) {
 *   async listingOf(scopeId: string, store: RequirementStore): Promise<StoreListing | null> { … }
 * }
 */
export abstract class StoreListingSource extends Port {
  /** Type-only port key. */
  declare readonly "~key": "requirements.StoreListingSource";

  /** The scope's listing on `store`; null when there is none yet. */
  abstract listingOf(scopeId: string, store: RequirementStore): Promise<StoreListing | null>;
}
