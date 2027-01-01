/**
 * Stackra file contract:
 * Purpose: the shape a cache namespace must have before it becomes part of an R2 key. A namespace is the server-side
 *          scope a token carries (`TURBO_CACHE_TOKENS[].namespace`, `TURBO_CACHE_LEGACY_NAMESPACE`), for example `pr`
 *          or `trusted`; it never comes from the request (STA-3969).
 * Boundary: a constant only; read-settings.ts checks every configured namespace against it.
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: scoped tokens); the Turborepo remote-cache API (v8).
 */

/** Letters, digits, `_` and `-`, so a namespace can never climb out of its key prefix. */
export const NAMESPACE_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
