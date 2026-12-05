/**
 * Stackra file contract:
 * Purpose: `CATALOGUE_DIR`, where the component catalogue sits inside @stackra/ui: `assets/data/catalogue`, published
 *          with the package (`files` has `assets`) and read as `@stackra/ui/assets/data/catalogue/index.json`.
 * Boundary: a constant only; gen writes the folder, the catalogue check and `stackra mcp` read it.
 * Runtime: node
 * Governing contract: STA-3297 (ship the catalogue inside @stackra/ui); ADR 0234 (static data under `assets/data`).
 */

/** The catalogue folder, relative to the @stackra/ui package root. */
export const CATALOGUE_DIR = "assets/data/catalogue";
