/**
 * Stackra file contract:
 * Purpose: `ProblemContext`, what the sender of a refusal adds to its problem details: the call's correlation id, the
 *          action key, the request path (`instance`) and an occurrence sentence (`detail`).
 * Boundary: a type only, read by `problemOf`. Every member is optional and left out of the body when absent. The
 *           `instance` is the path only (a query string can carry personal data, ADR 0232 amendment of 2026-12-09).
 * Runtime: isomorphic
 * Governing contract: ADR 0232 (amendment of 2026-12-09); ADR 0140 (decision 1); ADR 0147 (amendment of 2026-12-09:
 *                     one correlation id).
 */

/** `{ correlationId?, action?, instance?, detail? }`. */
export interface ProblemContext {
  /** The call's one correlation id, the one the answer's `x-request-id` echoes. */
  readonly correlationId?: string;

  /** The key of the action or query that refused (`orders.order.cancel@1`). */
  readonly action?: string;

  /** The request path the refusal answered (`/orders/ord_1/cancel`); a query string is dropped. */
  readonly instance?: string;

  /** A sentence about this occurrence that says nothing the caller may not see. */
  readonly detail?: string;
}
