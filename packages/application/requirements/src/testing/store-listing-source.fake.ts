/**
 * Stackra file contract:
 * Purpose: `StoreListingSourceFake`, a `StoreListingSource` for tests: it answers the listing set per scope and store,
 *          and null otherwise.
 * Boundary: testing only (the `./testing` entry).
 * Runtime: isomorphic
 * Governing contract: ADR 0022 (tests); STA-3735.
 */
import { Driver } from "@stackra/container";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { StoreListingSource } from "#contracts/ports/store-listing-source.port";
import type { StoreListing } from "#contracts/types/store-listing.type";

/**
 * Set a listing, then run the seller check.
 *
 * @example
 * new StoreListingSourceFake().set("scp_a", "app_store", { seller: "Acme Ltd", copyrightHolder: "© 2026 Acme Ltd" });
 */
export class StoreListingSourceFake extends Driver(StoreListingSource) {
  /** The listings by `<scope>|<store>`. */
  private readonly listings = new Map<string, StoreListing>();

  /** Sets the listing for one scope and store; returns the fake for chaining. */
  set(scopeId: string, store: RequirementStore, listing: StoreListing): this {
    this.listings.set(`${scopeId}|${store}`, listing);
    return this;
  }

  /** The listing set for the pair, else null. */
  async listingOf(scopeId: string, store: RequirementStore): Promise<StoreListing | null> {
    return this.listings.get(`${scopeId}|${store}`) ?? null;
  }
}
