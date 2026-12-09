/**
 * Stackra file contract:
 * Purpose: `WEBHOOK_LOG_EVENTS`, the names of the log lines `WebhookReceiver` writes about an inbound webhook it
 *          refused or dropped: a signature that did not verify, a verified body that did not parse, an event type no
 *          class handles, and an Integration the route names that nothing registered.
 * Boundary: internal; snake_case after the package key, as every log event name is. A line carries the provider, the
 *           connection id and the event type, never the body, a header, the signature or the secret.
 * Runtime: isomorphic
 * Governing contract: ADR 0231 (machine codes are snake_case); ADR 0184 (logs); ADR 0308 (rule 20); STA-3960.
 */

/** The receiver's log events. */
export const WEBHOOK_LOG_EVENTS = Object.freeze({
  /** A delivery's signature, id or timestamp did not verify; it was refused with 401. */
  signatureFailed: "webhooks.signature_failed",
  /** A verified delivery's body did not parse; it was refused with 400. */
  payloadInvalid: "webhooks.payload_invalid",
  /** A verified delivery's event type has no class; it was acknowledged and dropped. */
  eventUnrouted: "webhooks.event_unrouted",
  /** The route named an Integration with no registered webhook event, which the boot check should have refused. */
  routeMissing: "webhooks.route_missing",
});
