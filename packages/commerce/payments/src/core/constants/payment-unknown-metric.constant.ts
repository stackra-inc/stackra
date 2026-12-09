/**
 * Stackra file contract:
 * Purpose: `PAYMENT_UNKNOWN_METRIC`, the counter `PaymentService` adds one to each time a payment moves to `unknown`
 *          (its provider's answer was lost), so an operator can alert on a rising rate per provider.
 * Boundary: a module-level constant recorded through the contracts' `Metrics` port. Its one label is `provider`, a
 *           short list; a reference, a connection id or any other id is never a label (they go in the log line).
 * Runtime: isomorphic
 * Governing contract: ADR 0357 (decision 6: the unknown state); ADR 0184 (decision 1: OpenTelemetry metrics); STA-3964.
 */

/** Counter: payments that moved to `unknown`, labelled by `provider` only. */
export const PAYMENT_UNKNOWN_METRIC = "payment.unknown";
