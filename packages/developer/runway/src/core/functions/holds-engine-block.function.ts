/**
 * Stackra file contract:
 * Purpose: `holdsEngineBlock(document)`, whether a root runway document still holds the engine block
 *          (`providers.encore`) removed in 0.34.0, in any form: filled, empty or null. `parseRunway` and `readRunways`
 *          refuse such a root with `ENGINE_BLOCK_REMOVED`, so no reader of the root sees the block.
 * Boundary: pure; reads the document, changes nothing. It checks the key's presence only, before any schema, so the
 *           refusal is the one specific issue and never an "unknown vendor" pass.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (enforcement); the owner's ruling of 2026-12-04 ("hard remove now").
 */

/** A plain object as YAML parses a mapping. */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Whether `document` holds `providers.encore`.
 *
 * @param document - a root runway as YAML parses it.
 * @example
 * holdsEngineBlock({ providers: { encore: { app: "" } } }); // true
 * holdsEngineBlock({ providers: { aws: {} } }); // false
 */
export function holdsEngineBlock(document: unknown): boolean {
  const providers = isMapping(document) ? document["providers"] : undefined;
  return isMapping(providers) && "encore" in providers;
}
