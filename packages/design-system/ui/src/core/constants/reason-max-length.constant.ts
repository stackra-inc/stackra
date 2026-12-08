/**
 * Stackra file contract:
 * Purpose: `REASON_MAX_LENGTH`, the most characters the reason field of a ReasonDialog or HoldConfirmDialog takes when
 *          its rule sets none.
 * Boundary: data only; a rule's own `maxLength` wins.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 and STA-3033 (a reason before an audited change).
 */

/** Room for a few sentences, which is what an audit log's reason needs. */
export const REASON_MAX_LENGTH = 500;
