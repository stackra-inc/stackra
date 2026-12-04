/**
 * Stackra file contract:
 * Purpose: `hasRunwayEngineBlock(runway)`, whether a parsed root runway still carries the `providers.encore` block that
 *          0.34.0 removed, empty or filled. `stackra validate` and the `stackra dev` pre-flight refuse such a runway
 *          with `RUNWAY_ENGINE_BLOCK_REMOVED`, the same refusal gen prints.
 * Boundary: pure; looks only at whether the key is there and never reads a value from the block (the owner's ruling:
 *           the CLI never reads `providers.encore`).
 * Runtime: node
 * Governing contract: plan item V13 with the owner's ruling of 2026-12-04 ("hard remove now"); ADR 0296 (the root
 *                     runway).
 */

/** Whether `value` is a plain object (a YAML mapping). */
const isMapping = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Whether the parsed root runway has the removed block.
 *
 * @param runway - the root runway.yaml as `yaml` parsed it, or undefined when there is none.
 * @example
 * hasRunwayEngineBlock({ providers: { encore: null } }); // true: an empty block is refused too
 * hasRunwayEngineBlock({ providers: { aws: {} } }); // false
 */
export function hasRunwayEngineBlock(runway: unknown): boolean {
  // `Object.hasOwn`, not a truthy read: `encore:` with nothing under it parses to null and is refused too.
  return (
    isMapping(runway) &&
    isMapping(runway["providers"]) &&
    Object.hasOwn(runway["providers"], "encore")
  );
}
