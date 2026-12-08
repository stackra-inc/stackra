/**
 * Stackra file contract:
 * Purpose: `RequirementStore`, the app stores a requirement applies to: the Apple App Store and Google Play.
 * Boundary: codes only; the same codes as `MobileStore` in `@stackra/integrations/contracts` and runway's
 *           `MobileStoreAccount.store`, so the publishing gate answers the mobile job in its own words.
 * Runtime: isomorphic
 * Governing contract: ADR 0439 (decision 8); ADR 0545; STA-3735.
 */
import { Enum } from "@stackra/contracts";

/**
 * A requirement lists one or both; a store's checklist is every requirement that lists it.
 *
 * @example
 * catalogue.requirements.filter((definition) => definition.stores.includes(RequirementStore.AppStore));
 */
export const RequirementStore = Enum.of({
  /** Apple's App Store, through App Store Connect. */
  AppStore: ["app_store", {}],
  /** Google Play, through the Play Console. */
  GooglePlay: ["google_play", {}],
});

/** One of the codes above. */
export type RequirementStore = Enum.Value<typeof RequirementStore>;
