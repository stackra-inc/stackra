/**
 * Stackra file contract:
 * Purpose: `UnknownStoreListingSourceDriver`, the shipped driver of `StoreListingSource`: it knows no listing.
 * Boundary: fail-closed stand-in until a host binds a driver over its listing data (STA-3702) or the store APIs
 *           (`@Replaces(StoreListingSource)`): the seller check answers `listing_missing` and never passes.
 * Runtime: node
 * Governing contract: ADR 0545 (decision 6); STA-3735.
 */
import { Driver } from "@stackra/container";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { StoreListingSource } from "#contracts/ports/store-listing-source.port";
import type { StoreListing } from "#contracts/types/store-listing.type";

/**
 * No listing is known until a real driver says so.
 *
 * @example
 * await new UnknownStoreListingSourceDriver().listingOf(scopeId, "google_play"); // null
 */
export class UnknownStoreListingSourceDriver extends Driver(StoreListingSource) {
  /** Answers that no listing is known, for every scope and store, so the seller check fails closed. */
  async listingOf(_scopeId: string, _store: RequirementStore): Promise<StoreListing | null> {
    return null;
  }
}
