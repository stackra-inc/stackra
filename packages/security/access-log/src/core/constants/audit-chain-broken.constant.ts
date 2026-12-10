/**
 * Stackra file contract:
 * Purpose: `AUDIT_CHAIN_BROKEN`, the log event `VerifyAuditChainsAction` writes at error level when a tenant's access
 *          or audit chain fails verification (STA-3977 F1): the alert hook. Error-level log lines reach the error
 *          tracker, and the job's failure reaches the queue's failed-job alerting.
 * Boundary: a constant only; the line carries the tenant, the chain and the first broken sequence, never a row's
 *           content or a key.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 3, amendment of 2026-12-09); ADR 0147 (structured log events); STA-3977.
 */

/** The log event of a chain that failed verification. */
export const AUDIT_CHAIN_BROKEN = "audit_chain_broken";
