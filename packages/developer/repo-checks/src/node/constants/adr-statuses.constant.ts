/**
 * Stackra file contract:
 * Purpose: `ADR_STATUSES`, the values of an ADR page's frontmatter `status` (STA-3943), the lower-case form of the
 *          status vocabulary of the ADR template.
 * Boundary: data only; read by `checkAdrFrontmatter` and the backfill script's tests.
 * Runtime: node
 * Governing contract: ADR template (apps/docs/src/docs/adr/template.mdx, status vocabulary); ADR 0547; STA-3943.
 */

/** The allowed `status` values. */
export const ADR_STATUSES = ["proposed", "accepted", "deferred", "rejected", "superseded"] as const;
