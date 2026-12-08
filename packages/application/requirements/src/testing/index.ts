/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./testing` entry of @stackra/requirements (fakes of the store connection probe, the
 *          store listing source and the support desk) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; a running service never imports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); ADR 0022.
 */
export { StoreConnectionProbeFake } from "#testing/store-connection-probe.fake";
export { StoreListingSourceFake } from "#testing/store-listing-source.fake";
export { SupportDeskFake } from "#testing/support-desk.fake";
