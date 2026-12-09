/**
 * Stackra file contract:
 * Purpose: `ReleaseMember`, what the lockstep-version rule reads of one workspace member's package.json: its path,
 *          name, version and whether it is private.
 * Boundary: type only; `configFindings` reads the files.
 * Runtime: node
 * Governing contract: ADR 0013 (decision 4, amendment 2026-12-09); STA-3930.
 */

/** One workspace member as a release sees it. */
export type ReleaseMember = {
  /** The package.json path, repository-relative. */
  readonly path: string;

  /** The package name (`@stackra/ui`). */
  readonly name: string;

  /** The package version (`0.36.1`). */
  readonly version: string;

  /** True when the member is never published. */
  readonly private: boolean;
};
