/**
 * Stackra file contract:
 * Purpose: `DeviceAttestationRefusedError`, the one refusal of a native request without a verified device proof while
 *          device attestation is enforced (`device_attestation_refused`).
 * Boundary: kind `Forbidden`, not retryable, with no detail: it never says whether the proof was absent, invalid or
 *           unverifiable. Thrown only by `DeviceAttestationService.assertVerified`, which a host calls on the requests
 *           it hard-blocks; the email-code sends use the strict limits instead.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0140.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The refusal of an unverified native request in enforce mode.
 *
 * @example
 * throw DeviceAttestationRefusedError.create();
 */
export class DeviceAttestationRefusedError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {}
