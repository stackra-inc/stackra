/**
 * Stackra file contract:
 * Purpose: `PAYMENT_RESOLVE_AUDIT_KEY`, the key of the audit entry `PaymentService.resolve` writes when a manager
 *          settles an `unknown` payment by hand: the reference, the state it left and the state it was given, the
 *          reason and who resolved it.
 * Boundary: a module-level constant in the `<module>.<model>.<verb>@<major>` shape the action pipeline's keys use; the
 *           entry it keys never holds a card, a token or a customer's details.
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decision 1: security events and money changes are audited; decision 6: money events
 *                     are kept seven years); ADR 0357 (decision 6: a manual resolution with a reason); STA-3964;
 *                     STA-3958.
 */

/** The audit key of a manual resolution of an `unknown` payment. */
export const PAYMENT_RESOLVE_AUDIT_KEY = "payments.payment.resolve@1";
