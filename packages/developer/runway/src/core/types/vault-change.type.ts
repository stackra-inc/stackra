/**
 * Stackra file contract:
 * Purpose: `VaultChange`, one line of what a vault run did or would do (`provisionVault`, `ensureGeneratedSecrets`):
 *          the kind of object, the object by names, and its status: created, would be created (a `--names` or dry
 *          run), already there, blocked (a copy whose source does not exist yet), replaced (`--rotate`), or read (a
 *          digest).
 * Boundary: type only; names and statuses only. A value, a value's length or a token never appears here; the only
 *           derived facts a detail may carry are a key pair's public half and a value's SHA-256 (STA-4008).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendments of 2026-12-09); ADR 0173; STA-3858; STA-4008.
 */

/** One object of a vault run. */
export interface VaultChange {
  /** What kind of object. */
  readonly kind:
    | "project"
    | "environment"
    | "folder"
    | "identity"
    | "secret"
    | "copy"
    | "store"
    /** The public half of a key pair, stored as `<NAME>_PUBLIC_KEY` (public, so its detail may print it). */
    | "public-key"
    /** A value's SHA-256, printed for a reviewed file (`digest: sha256`); never the value. */
    | "digest";
  /** The object by names (`billing/staging:/runtime/IDENTITY_BFF_COOKIE_KEY`, `store billing_staging_x`). */
  readonly target: string;
  /**
   * What happened: `exists` is never changed, `blocked` waits for its source, `replaced` is a value made anew on an
   * explicit `--rotate`, `read` is a digest computed from the stored value.
   */
  readonly status: "created" | "would-create" | "exists" | "blocked" | "replaced" | "read";
  /** Why, for `blocked`; how, for a copy. Names only. */
  readonly detail?: string;
}
