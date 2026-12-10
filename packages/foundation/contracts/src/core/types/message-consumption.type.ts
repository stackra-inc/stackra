/**
 * Stackra file contract:
 * Purpose: `MessageConsumption`, what a consumer says about the one message it processes, so its consumer span is
 *          named and tagged by the OpenTelemetry messaging conventions: the destination it came from, the message's
 *          id and the messaging system.
 * Boundary: a type only; ids and names, never the message's body (ADR 0147 decision 3). The span is named
 *           `process <destination>`.
 * Runtime: isomorphic
 * Governing contract: ADR 0147 (amendment of 2026-12-09 (b)); ADR 0184 (decision 1); OpenTelemetry messaging semantic
 *                     conventions (`messaging.destination.name`, `messaging.message.id`, `messaging.system`,
 *                     `messaging.operation.type`).
 */

/** The message a consumer span processes. */
export interface MessageConsumption {
  /** The topic or queue it was delivered from (`queue.default`, `orders.order.paid.v1`). */
  readonly destination: string;

  /** The broker's id of the message, when it has one. */
  readonly messageId?: string;

  /** The messaging system (`encore_pubsub`, `cloudflare_queues`, `postgres`); absent when the caller does not know. */
  readonly system?: string;
}
