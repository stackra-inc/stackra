/**
 * Stackra file contract:
 * Purpose: `WEBHOOK_METRICS`, the names of the counters `WebhookReceiver` adds to when it refuses or drops an inbound
 *          webhook, so a dashboard sees a provider's bad signatures, unreadable bodies and unrouted event types.
 * Boundary: internal. Every counter carries one label, `provider` (the Integration's provider code, a bounded set);
 *           never a connection id, an event id, an event type or anything of the body.
 * Runtime: isomorphic
 * Governing contract: ADR 0184 (decision 1: OpenTelemetry metrics); ADR 0308 (rule 20); STA-3960.
 */

/** The receiver's counters. */
export const WEBHOOK_METRICS = Object.freeze({
  /** Deliveries refused because the signature, id or timestamp did not verify. */
  signatureFailed: "webhooks.signature.failed",
  /** Verified deliveries refused because the body did not parse. */
  payloadInvalid: "webhooks.payload.invalid",
  /** Verified deliveries acknowledged and dropped because no class handles their event type. */
  eventUnrouted: "webhooks.event.unrouted",
  /** Deliveries to an Integration with no registered webhook event (a wiring mistake the boot check refuses). */
  routeMissing: "webhooks.route.missing",
});
