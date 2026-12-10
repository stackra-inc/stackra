/**
 * Stackra file contract:
 * Purpose: what a cache token may do: `read` (status, events, HEAD, GET and the artifacts query) or `readwrite` (the
 *          same plus `PUT /v8/artifacts/:hash`). A `read` token's upload answers 403 (STA-3969).
 * Boundary: a type only.
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: scoped tokens).
 */

/** A token's role. */
export type TurboCacheRole = "read" | "readwrite";
