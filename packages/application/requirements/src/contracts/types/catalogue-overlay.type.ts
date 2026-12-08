/**
 * Stackra file contract:
 * Purpose: `CatalogueOverlay`, a market's changes to the base requirement catalogue (a market pack for the
 *          Requirements Center): the patches it applies, in order.
 * Boundary: type only; the bundled source ships overlays as data in `assets/data/requirements/markets/`, and a host's
 *           `RequirementCatalogueSource` driver may serve its own. The engine names no market.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("market packs"); the configuration-not-code rule.
 */
import type { RequirementPatch } from "#contracts/types/requirement-patch.type";

/**
 * The market id is whatever the deployment's market packs call it; settings pick it.
 *
 * @example
 * const overlay: CatalogueOverlay = { market: "eu", version: "2026-12-08", patches: [{ id: "duns_number", removed: true }] };
 */
export type CatalogueOverlay = {
  /** The market this overlay is for. */
  readonly market: string;
  /** The overlay's own version. */
  readonly version: string;
  /** The changes, applied in order. */
  readonly patches: readonly RequirementPatch[];
};
