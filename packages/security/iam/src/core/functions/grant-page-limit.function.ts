/**
 * Stackra file contract:
 * Purpose: `grantPageLimit(limit)`, the page size of a `RoleGrants` driver's grant list: 1 to 100 rows, 20 when the
 *          caller names none.
 * Boundary: pure; throws `RangeError` for any other size, so the memory and the Postgres drivers page alike.
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 7.3); ADR 0208 (decision 2).
 */

/** A page size when the caller names none, and the most a page holds. */
const PAGE = { fallback: 20, max: 100 } as const;

/**
 * A grant page size within 1 to 100; 20 when absent.
 *
 * @throws RangeError for a size that is not a whole number from 1 to 100.
 * @example
 * grantPageLimit(undefined); // 20
 */
export function grantPageLimit(limit: number | undefined): number {
  if (limit === undefined) return PAGE.fallback;
  if (!Number.isInteger(limit) || limit < 1 || limit > PAGE.max)
    throw new RangeError(`A page holds 1 to ${PAGE.max} rows, got ${limit}`);
  return limit;
}
