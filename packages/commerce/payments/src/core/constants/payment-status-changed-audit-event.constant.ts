/**
 * Stackra file contract:
 * Purpose: `PAYMENT_STATUS_CHANGED`, the audit event of every payment status change `PaymentService` stores (STA-3958):
 *          `pending` to `captured`, `authorized` to `voided`, into and out of `unknown`, and the rest. Money events
 *          are kept seven years (ADR 0212 decision 6), and the counter of the same name is labelled by provider and the
 *          two states.
 * Boundary: a frozen definition. The entry keeps the reference, provider, connection, the two states and the amount;
 *           never a card, a token or a provider body. Every change is written (no sampling by default).
 * Runtime: isomorphic
 * Governing contract: ADR 0212 (decisions 1 and 6, as amended 9 Dec 2026 by STA-3958); ADR 0357.
 */
import type { AuditEventDefinition } from "@stackra/actions";

/** A payment's status changed. */
export const PAYMENT_STATUS_CHANGED: AuditEventDefinition = Object.freeze({
  name: "payment.status_changed",
  key: "payment.status_changed@1",
});
