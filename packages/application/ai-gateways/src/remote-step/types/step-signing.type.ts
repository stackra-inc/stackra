/**
 * Stackra file contract:
 * Purpose: `StepSigning`, what a remote step signature covers: the label (request or answer), the key id, the method
 *          and path of the request, the signing time, the request's nonce and the body.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/** What one signature covers. */
export interface StepSigning {
  /** `REMOTE_STEP_WIRE.requestLabel` or `.answerLabel`. */
  readonly label: string;
  /** The signing key's id. */
  readonly kid: string;
  /** The request's method (`POST`). */
  readonly method: string;
  /** The request's path (`/run`). */
  readonly path: string;
  /** The signing time, in epoch seconds, as sent. */
  readonly time: string;
  /** The request's nonce; the answer is bound to it. */
  readonly nonce: string;
  /** The body the signature covers (hashed into the canonical string). */
  readonly body: string;
}
