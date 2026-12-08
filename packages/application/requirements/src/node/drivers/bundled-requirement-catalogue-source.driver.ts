/**
 * Stackra file contract:
 * Purpose: `BundledRequirementCatalogueSourceDriver`, the `bundled` driver of `RequirementCatalogueSource`: the base
 *          store catalogue and the market overlays this package ships in `assets/data/requirements/`.
 * Boundary: reads through `REQUIREMENT_PACK_LOADERS` (lazy JSON imports); returns the data unchecked
 *           (`resolveCatalogue` checks it). A market with no bundled overlay answers null. A host that edits catalogues
 *           in its own dashboard replaces it with `@Replaces(RequirementCatalogueSource)`.
 * Runtime: node
 * Governing contract: STA-3735 ("requirements are configuration (market packs, dashboard-editable)").
 */
import { Driver } from "@stackra/container";

import { RequirementCatalogueSource } from "#contracts/ports/requirement-catalogue-source.port";
import { REQUIREMENT_PACK_LOADERS } from "#core/constants/requirement-pack-loaders.constant";

/**
 * The packs bundled with the package.
 *
 * @example
 * const base = await new BundledRequirementCatalogueSourceDriver().base();
 */
export class BundledRequirementCatalogueSourceDriver extends Driver(RequirementCatalogueSource) {
  /** The base store catalogue. */
  async base(): Promise<unknown> {
    return (await REQUIREMENT_PACK_LOADERS.base()).default;
  }

  /** The bundled overlay of `market`; null when the package ships none for it. */
  async overlay(market: string): Promise<unknown> {
    const load = REQUIREMENT_PACK_LOADERS.markets[market];
    return load === undefined ? null : (await load()).default;
  }
}
