/**
 * Stackra file contract:
 * Purpose: `SuppressionReason`, why an address is on the suppression list: the provider reported a hard bounce
 *          (`bounced`), the recipient marked a mail as spam (`complained`), or a person put it there by hand from the
 *          console (`manual`).
 * Boundary: a type only, a literal union with no enum (the reasons are the provider-neutral codes the delivery
 *           callbacks and the console write). A soft bounce is never a reason: it is retried, not suppressed.
 * Runtime: isomorphic
 * Governing contract: ADR 0223 (notifications); ADR 0086 (decision 1: delivery tracking); STA-3543.
 */

/** Why an address is suppressed. */
export type SuppressionReason = "bounced" | "complained" | "manual";
