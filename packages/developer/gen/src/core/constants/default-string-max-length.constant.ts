/**
 * Stackra file contract:
 * Purpose: `DEFAULT_STRING_MAX_LENGTH`, the most characters a request-carrying shape's string field accepts when it
 *          states no `@Str({ max })` of its own (STA-3979, F10 of the 2026-12-09 security audit).
 * Boundary: a number only. A generated `z.string()` with no bound let a caller send a megabyte into a column, a log
 *           line or a search index per field; the 1 MB body cap bounds the request, not each field. 4,096 holds any
 *           name, address, URL, token or sentence; a field that carries long text states its own `@Str({ max })`, which
 *           always wins. Only the zod schema of the generated `X$` gets the default; the manifest's JSON Schema is
 *           unchanged, so the contract comparison against the last release sees no narrowed input. The shapes it applies
 *           to are `BOUNDED_SHAPE_KINDS`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: the shape compiler); ADR 0305 (rule 1); STA-3979.
 */

/** The longest a string field of a bounded shape may be when it states no `max`. */
export const DEFAULT_STRING_MAX_LENGTH = 4096;
