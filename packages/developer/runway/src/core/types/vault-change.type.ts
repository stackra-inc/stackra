/**
 * Stackra file contract:
 * Purpose: `VaultChange`, one line of what a vault run did or would do (`provisionVault`, `ensureGeneratedSecrets`):
 *          the kind of object, the object by names, and its status: created, would be created (a `--names` or dry
 *          run), already there, or blocked (a copy whose source does not exist yet).
 * Boundary: type only; names and statuses only. A value, a value's length or a token never appears here.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0173; STA-3858.
 */

/** One object of a vault run. */
export interface VaultChange {
  /** What kind of object. */
  readonly kind: "project" | "environment" | "folder" | "identity" | "secret" | "copy" | "store";
  /** The object by names (`billing/staging:/runtime/IDENTITY_BFF_COOKIE_KEY`, `store billing_staging_x`). */
  readonly target: string;
  /** What happened: `exists` is never changed, `blocked` waits for its source. */
  readonly status: "created" | "would-create" | "exists" | "blocked";
  /** Why, for `blocked`; how, for a copy. Names only. */
  readonly detail?: string;
}
