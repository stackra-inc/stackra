/**
 * Stackra file contract:
 * Purpose: `IDP_ADMIN_DRIVERS`, the `IdpAdmin` drivers of this package, by name: `zitadel` (the provider's admin
 *          APIs, the default) and `memory` (the local/mock driver, for dev, tests and a preview that has no ZITADEL).
 * Boundary: names only. `IdpAdminOptions.driver` selects one (`config:identity.idp_admin.driver`).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 16); ADR 0410.
 */

/**
 * The `IdpAdmin` drivers of this package, by name: `zitadel` (the default) and `memory` (local/mock).
 */
export const IDP_ADMIN_DRIVERS = ["memory", "zitadel"] as const;
