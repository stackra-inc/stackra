/**
 * Stackra file contract:
 * Purpose: `SourceRole`, the inputs an asset slot is made from, named by what they are rather than by file: each role
 *          resolves through `brand.yaml` to one file (or to the colours), with its fallbacks (`SOURCE_ROLES`).
 * Boundary: a type in the leaf entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D2).
 */

/**
 * An input of a slot.
 *
 * @example
 * const inputs: readonly SourceRole[] = ["appIcon"];
 */
export type SourceRole =
  /** `mark`. */
  | "mark"
  /** `markMono`, else `mark`. */
  | "markMono"
  /** `logo.light`. */
  | "logo"
  /** `logo.dark`, else `logo.light`. */
  | "logoDark"
  /** `overrides.appIcon`, else `mark` composed on `colors.brand`. */
  | "appIcon"
  /** `overrides.splash`, else `mark`. */
  | "splash"
  /** `overrides.social`, else `logo.light` composed on the light background. */
  | "social"
  /** `overrides.iosIconComposer` (no fallback). */
  | "iconComposer"
  /** `colors` (never a placeholder: colours are not a mark). */
  | "colors";
