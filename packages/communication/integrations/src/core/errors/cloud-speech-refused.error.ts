/**
 * Stackra file contract:
 * Purpose: `CloudSpeechRefusedError` (`cloud_speech_refused`), the refusal when a speech session may not reach any
 *          cloud provider: the person is handled as a minor, whose audio stays on the device (ADR 0538 decision 27).
 * Boundary: kind `Forbidden`, never retryable. Its details carry no audio, no text and no person id; the client keeps
 *           dictation on the device or hides the microphone.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 27); ADR 0140; ADR 0328.
 */
import { ErrorKind, Refusal } from "@stackra/errors";

/**
 * The session may not use cloud speech.
 *
 * @example
 * throw CloudSpeechRefusedError.create({ reason: "minor" });
 */
export class CloudSpeechRefusedError extends Refusal({
  kind: ErrorKind.Forbidden,
  retryable: false,
}) {
  /** Why the session was refused: `minor`, for a person handled as a minor. */
  reason?: string;
}
