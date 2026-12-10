/**
 * Stackra file contract:
 * Purpose: `TENANT_STORE_DRIVERS`, the driver names this package ships for its tenant stores (`TenantDirectory`,
 *          `TenantMembers`, `TenantProfile`, `TenantTokens`, `TenantPlacement` and `TenantShares`): `memory` for dev
 *          and tests, `postgres` for every deployed environment.
 * Boundary: the stand-in for the driver table gen writes into `#stackra/wiring`; the `DriverRegistry` augmentation
 *           reads it, so this package's own names never drift. It is not the full list a store accepts: a product may
 *           register its own durable driver of any of the six ports (Figentra OS's `records_scope_tokens` for
 *           `TenantTokens`), which its generated wiring adds under `MemberDriverRegistry` and the container checks
 *           against the merged driver table at boot (ADR 0541, amendment of 2026-12-09). A port joins this list when
 *           its `postgres` driver lands (ADR 0541, decision 4).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 1 and 4; amendment of 2026-12-09); ADR 0294 (decision 16: drivers named by
 *                     file); ADR 0266 (decision 2); STA-4009.
 */

/** The tenant store drivers of this package, by name; `memory` is the default and is refused outside dev and test. */
export const TENANT_STORE_DRIVERS = ["memory", "postgres"] as const;
