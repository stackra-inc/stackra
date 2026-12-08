/**
 * Stackra file contract:
 * Purpose: `REQUIREMENT_PACK_LOADERS`, lazy loaders of the catalogue packs this package bundles in
 *          `assets/data/requirements/`: the base store catalogue and each market overlay.
 * Boundary: data only; a dynamic `import()` with a JSON import attribute, so a bundler splits each pack out. Returns
 *           the parsed JSON unchecked: `resolveCatalogue` checks it. The package ships no market overlay yet; a market
 *           pack is added as a file under `markets/` and a line here, or served by a host's
 *           `RequirementCatalogueSource` driver, never written into code.
 * Runtime: isomorphic
 * Governing contract: STA-3735 ("market packs"); the bundled-pack pattern of @stackra/market-packs.
 */

/** The base catalogue and the market overlays, by name. */
export const REQUIREMENT_PACK_LOADERS: {
  readonly base: () => Promise<{ default: unknown }>;
  readonly markets: Readonly<Record<string, () => Promise<{ default: unknown }>>>;
} = Object.freeze({
  base: () => import("../../../assets/data/requirements/stores.json", { with: { type: "json" } }),
  markets: Object.freeze({}),
});
