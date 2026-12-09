/**
 * Stackra file contract:
 * Purpose: `WebhookPayloadInvalidError` (`webhook_payload_invalid`), the refusal of an inbound provider webhook whose
 *          signature verified but whose body does not parse (not JSON, or not the form body its recipe names), so the
 *          route answers 400 and the provider stops retrying a delivery that can never succeed.
 * Boundary: kind `Validation` (HTTP 400), never retryable, no details: nothing of the body travels with it. The parse
 *           error is kept as its non-enumerable `cause` for a developer; the message names no byte of the body.
 *           Thrown by `WebhookReceiver` after verification and before anything is routed or written.
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rules 15, 16 and 20); ADR 0140 (envelope and kinds); ADR 0328 (`create`); STA-3960.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/** The verified webhook's body is not a payload the receiver can read; nothing runs. */
export class WebhookPayloadInvalidError extends Refusal({
  kind: ErrorKind.Validation,
  retryable: false,
}) {}
