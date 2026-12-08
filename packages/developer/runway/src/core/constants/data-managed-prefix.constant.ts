/**
 * Stackra file contract:
 * Purpose: `DATA_MANAGED_PREFIX`, the opening of the comment Runway puts on every database and role it manages (ADR
 *          0544 decision 8); a revoke or drop touches only objects whose comment starts with it.
 * Boundary: data only; no value in it is a secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decision 6; proposed, STA-3616).
 */
/** The prefix of every comment Runway writes; an object without it is not Runway's. */
export const DATA_MANAGED_PREFIX = "managed-by: runway ";
