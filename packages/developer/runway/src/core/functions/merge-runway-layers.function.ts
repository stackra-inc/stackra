/**
 * Stackra file contract:
 * Purpose: `mergeRunwayLayers(layers)`, the one merge rule of Runway's layers (plan item A42): layers stack lowest
 *          first; an object merges key by key, so a layer adds or overrides one value without repeating its
 *          neighbours; an array, a scalar or null replaces whatever lay below it whole. It returns the merged value
 *          and every leaf with the layer that set it.
 * Boundary: pure; plain YAML values in (objects, arrays, scalars), fresh values out, so no caller can change a
 *           layer (the built-in defaults are frozen) through the result. It validates nothing: `parseRunway` checks
 *           the merged value.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42 (layers 1 to 4).
 */
import type { RunwayValueSource } from "#core/enums/runway-value-source.enum";
import type { ResolvedEntry } from "#core/types/resolved-entry.type";
import type { RunwayLayer } from "#core/types/runway-layer.type";

/** A plain object as YAML parses a mapping (not an array, not null). */
function isMapping(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The key of `path` in the source table; JSON keeps keys that hold dots apart (`queue.broker`). */
const keyOf = (path: readonly string[]): string => JSON.stringify(path);

/**
 * `top` laid over `base` at `path`, recording the source of every path `top` sets in `sources`. The keys `top` names
 * come first, in its order, then the keys only `base` holds, so the file's own order leads in the result.
 */
function overlay(
  base: unknown,
  top: unknown,
  path: readonly string[],
  sourceOf: (path: readonly string[]) => RunwayValueSource,
  sources: Map<string, RunwayValueSource>,
): unknown {
  if (top === undefined) return base;
  sources.set(keyOf(path), sourceOf(path));
  if (!isMapping(top)) return structuredClone(top);
  // A mapping over anything that is not one replaces it, as YAML's own last-wins would.
  const below = isMapping(base) ? base : {};
  const merged: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(top))
    merged[key] = overlay(below[key], value, [...path, key], sourceOf, sources);
  for (const [key, value] of Object.entries(below)) if (!(key in merged)) merged[key] = value;
  return merged;
}

/** Every leaf under `value` at `path`, in document order: a scalar, an array or an empty mapping. */
function leavesOf(
  value: unknown,
  path: readonly string[],
  sources: ReadonlyMap<string, RunwayValueSource>,
  into: ResolvedEntry[],
): void {
  if (isMapping(value) && Object.keys(value).length > 0) {
    for (const [key, child] of Object.entries(value))
      leavesOf(child, [...path, key], sources, into);
    return;
  }
  // Every leaf was set by some layer, so the table has it; the root itself is never a leaf of a real document.
  const source = sources.get(keyOf(path));
  if (source !== undefined) into.push({ path, value, source });
}

/**
 * The layers merged, lowest first, with every leaf of the result and its source.
 *
 * @param layers - the layers, lowest first: built-in defaults, the hosting preset, the root file, a member file.
 * @example
 * mergeRunwayLayers([
 *   { value: { lanes: { portStep: 100 } }, source: "built-in" },
 *   { value: { lanes: { enabled: true } }, source: "root" },
 * ]).value; // { lanes: { enabled: true, portStep: 100 } }
 */
export function mergeRunwayLayers(layers: readonly RunwayLayer[]): {
  readonly value: unknown;
  readonly entries: readonly ResolvedEntry[];
} {
  const sources = new Map<string, RunwayValueSource>();
  let value: unknown;
  for (const layer of layers) {
    const { source } = layer;
    const sourceOf = typeof source === "function" ? source : () => source;
    value = overlay(value, layer.value, [], sourceOf, sources);
  }
  const entries: ResolvedEntry[] = [];
  if (isMapping(value)) leavesOf(value, [], sources, entries);
  return { value, entries };
}
