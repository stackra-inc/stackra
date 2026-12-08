/**
 * Stackra file contract:
 * Purpose: `RequirementCatalogueSource`, where the requirement catalogue comes from: the base pack and a market's
 *          overlay.
 * Boundary: a port. The shipped driver (`BundledRequirementCatalogueSourceDriver`) reads the packs this package keeps
 *           in `assets/data/requirements/`; a host that edits catalogues in its own dashboard binds a driver over its
 *           store. The result is validated by `resolveCatalogue`, whatever the source.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("requirements are configuration (market packs, dashboard-editable), not code").
 */
import { Port } from "@stackra/contracts";

/**
 * Raw data in, validated catalogue out (`resolveCatalogue`).
 *
 * @example
 * const base = await source.base();
 * const overlay = await source.overlay("eu");
 */
export abstract class RequirementCatalogueSource extends Port {
  /** Type-only port key. */
  declare readonly "~key": "requirements.RequirementCatalogueSource";

  /** The base catalogue, unchecked (the resolver checks its shape). */
  abstract base(): Promise<unknown>;

  /** The market's overlay (a `CatalogueOverlay` once checked), unchecked; null when the market has none. */
  abstract overlay(market: string): Promise<unknown>;
}
