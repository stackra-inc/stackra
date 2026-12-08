/**
 * Stackra file contract:
 * Purpose: `sellerOutcome(listing, legalName, requireCopyright)`, the `listing_names_member` check: passes when the
 *          store listing names the member's legal entity as seller and, where the store has one (the App Store), in the
 *          copyright line.
 * Boundary: pure. The legal name is the member's recorded answer on the enrolment requirement the catalogue names
 *           (`legalNameFrom`); no answer, no listing or an unknown seller fails. With `requireCopyright` a missing
 *           copyright line fails too; without it (Google Play has no copyright field) a line present is still checked.
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decision 6).
 */
import type { CheckOutcome } from "#contracts/types/check-outcome.type";
import type { StoreListing } from "#contracts/types/store-listing.type";
import { CHECK_MESSAGES } from "#core/constants/check-messages.constant";
import { sameLegalName } from "#core/functions/same-legal-name.function";

/**
 * Seller equal, copyright containing.
 *
 * @example
 * sellerOutcome({ seller: "Acme Ltd", copyrightHolder: "© 2026 Acme Ltd" }, "Acme Ltd", true).passed; // true
 */
export function sellerOutcome(
  listing: StoreListing | null,
  legalName: string | null,
  requireCopyright: boolean,
): CheckOutcome {
  if (legalName === null || legalName.trim() === "") {
    return {
      passed: false,
      code: "legal_name_missing",
      message: CHECK_MESSAGES["legal_name_missing"] ?? null,
    };
  }
  if (listing === null) {
    return {
      passed: false,
      code: "listing_missing",
      message: CHECK_MESSAGES["listing_missing"] ?? null,
    };
  }
  const seller = listing.seller !== null && sameLegalName(listing.seller, legalName, "equal");
  const copyright =
    listing.copyrightHolder === null
      ? !requireCopyright
      : sameLegalName(listing.copyrightHolder, legalName, "contains");
  if (!seller || !copyright) {
    return {
      passed: false,
      code: "seller_mismatch",
      message: CHECK_MESSAGES["seller_mismatch"] ?? null,
    };
  }
  return { passed: true, code: "seller_ok", message: null };
}
