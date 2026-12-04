/**
 * Stackra file contract:
 * Purpose: `RunwayDefault`, one row of `RUNWAY_DEFAULTS`, the one table of root runway defaults the loader, `stackra
 *          runway show --resolved` and the published schema all read (plan item A42, the owner's direction of
 *          2026-12-04): a key path, its level, its default value when Runway has one, and whether the hosting preset
 *          gives it instead of the table.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42.
 */
import type { RunwayKeyLevel } from "#core/enums/runway-key-level.enum";

/** One root runway key Runway has a default or a level for. */
export type RunwayDefault = {
  /** The keys from the top of the root runway (`["environments", "staging", "tier"]`). */
  readonly path: readonly string[];
  /** Must-have or recommended. */
  readonly level: RunwayKeyLevel;
  /** The default; absent for an app's own fact Runway can never guess (its project, its region). */
  readonly value?: unknown;
  /**
   * True when the value comes from the hosting preset (`HOSTING_PRESETS`) rather than this table, and only for an
   * environment with no `destinations` block; `value` is then the default preset's, for the schema and the diff.
   */
  readonly fromHosting?: true;
};
