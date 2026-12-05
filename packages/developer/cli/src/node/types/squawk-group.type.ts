/**
 * Stackra file contract:
 * Purpose: `SquawkGroup`, one group of compiled migrations the `migrations` phase of `stackra check` lints in one Squawk
 *          run: its name, the flags it adds and its files (`squawkGroups`).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0159 (decision 3); the CI/CD ownership design of 2026-12-04 (STA-3278).
 */

/** One group of migrations and the extra Squawk flags it takes. */
export type SquawkGroup = {
  /** The group's name, for a finding: `app`, `app online`, `framework`, `framework online`. */
  readonly name: string;

  /** The flags this group adds to the shared ones (`--assume-in-transaction`, the framework exclusions). */
  readonly flags: readonly string[];

  /** The migration files in it, in the order given. */
  readonly files: readonly string[];
};
