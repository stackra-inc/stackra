/**
 * Stackra file contract:
 * Purpose: `OUTBOX_LOG_EVENTS`, the names of the log lines the relays and the inboxes write, and on the Workers target
 *          (ADR 0542) the integration event consumer: a Queues message that is not an event, and a receipt that failed
 *          and is retried.
 * Boundary: internal; snake_case after the package key, as every log event name is. A line carries ids, codes and
 *           counts, never a payload.
 * Runtime: isomorphic
 * Governing contract: ADR 0231 (machine codes are snake_case); ADR 0184 (logs).
 */

/** The relay's log events. */
export const OUTBOX_LOG_EVENTS = Object.freeze({
  /** A message failed its last delivery and was dead-lettered. */
  messageDead: "outbox.message_dead",
  /** An event message of a wire name its service does not publish was dead-lettered unpublished (STA-1792). */
  messageForeign: "outbox.message_foreign",
  /** A change consumer failed its last attempt; its cursor stalled until it is resumed or replayed. */
  consumerStalled: "outbox.consumer_stalled",
  /** A relay tick failed to read or record messages and paused. */
  relayFailed: "outbox.relay_failed",
  /** The inbox refused a received event whose actor does not belong to the scope its envelope claims (STA-3981). */
  inboxActorMismatch: "outbox.inbox_actor_mismatch",
  /** A cross-app delivery failed its last attempt, or its subscriber refused it for good, and was dead-lettered. */
  deliveryDead: "outbox.delivery_dead",
  /** A cross-app relay tick failed to read, sign or record deliveries and paused. */
  crossAppRelayFailed: "outbox.cross_app_relay_failed",
  /** The inbox refused a request it could not verify (the reason only, never the body). */
  inboxUnverified: "outbox.inbox_unverified",
  /** The inbox refused a verified request for an event its producer does not publish. */
  inboxForbidden: "outbox.inbox_forbidden",
  /** The inbox refused a verified request whose envelope or data broke its schema. */
  inboxInvalid: "outbox.inbox_invalid",
  /** A Cloudflare Queues message was not an integration event (a poison message): acknowledged without a receipt. */
  messagePoisoned: "outbox.message_poisoned",
  /** A Cloudflare Queues event's receipt failed; Queues delivers it again after a backoff. */
  receiptFailed: "outbox.receipt_failed",
});
