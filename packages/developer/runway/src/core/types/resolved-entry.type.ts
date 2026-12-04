/**
 * Stackra file contract:
 * Purpose: `ResolvedEntry`, one value of a resolved runway with where it came from: the `--json` row of `stackra
 *          runway show` and what the YAML form prints as `<key>: <value> # <source>`.
 * Boundary: type only. A leaf is a scalar, an array (a higher layer replaces an array whole) or an empty object.
 *           Runway files hold secret NAMES only, so no entry carries a secret value.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; ADR 0173 (names only); plan A42 (recommendation 3).
 */
import type { RunwayValueSource } from "#core/enums/runway-value-source.enum";

/** One resolved leaf value. */
export type ResolvedEntry = {
  /** The keys from the top of the document to the value; a key may hold a dot (`queue.broker`), so not joined. */
  readonly path: readonly string[];
  /** The resolved leaf value itself: a scalar, an array or an empty object. */
  readonly value: unknown;
  /** The layer it came from. */
  readonly source: RunwayValueSource;
};
