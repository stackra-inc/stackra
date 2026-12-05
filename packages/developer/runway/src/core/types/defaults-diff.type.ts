/**
 * Stackra file contract:
 * Purpose: `DefaultsDiff`, a root runway compared with Runway's defaults (`compareWithDefaults`): the keys the file
 *          writes with exactly the default value, and the must-have and recommended keys that still hold no value
 *          for an environment the app has, so a developer sees what is left before shipping.
 * Boundary: type only; the `--json` data of `stackra runway show --resolved --diff`.
 * Runtime: isomorphic
 * Governing contract: ADR 0296; plan A42 (the owner's direction of 2026-12-04).
 */
import type { RunwayKeyLevel } from "#core/enums/runway-key-level.enum";

/** A root runway against the defaults table. */
export type DefaultsDiff = {
  /** Keys the file writes whose value equals Runway's default for them. */
  readonly equal: readonly { readonly path: readonly string[]; readonly value: unknown }[];
  /** Keys with a level and no value, in the file or from a default. */
  readonly missing: readonly { readonly path: readonly string[]; readonly level: RunwayKeyLevel }[];
};
