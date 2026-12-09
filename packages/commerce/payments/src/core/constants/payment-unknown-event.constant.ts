/**
 * Stackra file contract:
 * Purpose: `PAYMENT_UNKNOWN_EVENT`, the logger event `PaymentService` writes at warn level when a provider call's
 *          answer is lost and the payment moves to `unknown`, the riskiest money state: the provider may or may not
 *          have taken the money, and nothing may act on it until `reconcile` or a manual `resolve`.
 * Boundary: a module-level constant written through the contracts' `Logger` port. The fields that go with it are the
 *           merchant reference, the provider, the connection id and the operation; never a card, a token, a body or a
 *           customer's details.
 * Runtime: isomorphic
 * Governing contract: ADR 0357 (decision 6: the unknown state); ADR 0184 (telemetry and logs); STA-3964.
 */

/** Warn level: a payment moved to `unknown` because its provider's answer was lost. */
export const PAYMENT_UNKNOWN_EVENT = "payments.payment.unknown";
