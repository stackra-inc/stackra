/**
 * Stackra file contract:
 * Purpose: `PLATFORM_AUDIT_SCOPE_ID`, the scope id of the platform's own audit chain: where `PostgresAuditTrailDriver`
 *          files an entry that belongs to no tenant (a failed sign-in, a webhook rejected at the platform's URL, a
 *          platform call), so it is chained and kept like any other instead of dropped (STA-3958).
 * Boundary: a reserved public id of a scope node that no tenant can have: `scp_` and twenty-six zeros, which a minted
 *           id (a UUIDv7 with its version bits set) never is. Tenants never read it (their row policy compares with
 *           their own id); platform operators read it through the audited platform endpoint.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decisions 1 and 3, as amended 9 Dec 2026 by STA-3958: a scope-less entry is kept on
 *                     the platform chain); ADR 0239 (equality on `tenant_id`).
 */

/** The scope id the platform audit chain is filed under. */
export const PLATFORM_AUDIT_SCOPE_ID = "scp_00000000000000000000000000";
