/**
 * Stackra file contract:
 * Purpose: `RunwayLayer`, one layer `mergeRunwayLayers` stacks (plan item A42): a plain runway value and where its
 *          values came from, either one source for the whole layer or a source per path (a member's inherited
 *          values keep the source the root resolved them from).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42 (the four layers).
 */
import type { RunwayValueSource } from "#core/enums/runway-value-source.enum";

/** One layer, lowest first in the list `mergeRunwayLayers` takes. */
export type RunwayLayer = {
  /** A plain value as YAML parses it: objects, arrays and scalars only. */
  readonly value: unknown;
  /** The source of every value in the layer, or the source of the value at one key path. */
  readonly source: RunwayValueSource | ((path: readonly string[]) => RunwayValueSource);
};
