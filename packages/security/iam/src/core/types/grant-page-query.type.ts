/**
 * Stackra file contract:
 * Purpose: `GrantPageQuery`, what a `RoleGrants` driver's grant list (`list`) takes: the cursor a previous page gave and
 *          the page size, shared by the memory and the Postgres drivers.
 * Boundary: type only; each driver checks the cursor is one it gave and the size is 1 to 100 (`grantPageLimit`).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decision 7.3); ADR 0208 (decision 2).
 */

/** What a grant list takes; both fields are optional. */
export type GrantPageQuery = {
  /** The `nextCursor` of the previous page; the first page when absent. */
  readonly cursor?: string;
  /** The page size, 1 to 100; 20 when absent. */
  readonly limit?: number;
};
