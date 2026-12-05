/**
 * Stackra file contract:
 * Purpose: `REMOTE_STEP_WIRE`, the remote step's wire constants: the header names (key id, time, nonce, signature),
 *          the two signing labels that keep a request from passing as an answer and back, the clock skew, and the
 *          largest body either side reads.
 * Boundary: data only.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29: `./remote-step`, a signed request and response).
 */

/** The remote step's wire constants. */
export const REMOTE_STEP_WIRE = Object.freeze({
  /** The header naming the signing key's id. */
  kidHeader: "x-step-kid",
  /** The header carrying the signing time, in epoch seconds. */
  timeHeader: "x-step-ts",
  /** The header carrying the request's single-use nonce (the answer repeats it). */
  nonceHeader: "x-step-nonce",
  /** The header carrying the HMAC SHA-256 signature of the canonical string, hex. */
  signatureHeader: "x-step-signature",
  /** The label a request's canonical string starts with. */
  requestLabel: "stackra.step.request.v1",
  /** The label an answer's canonical string starts with. */
  answerLabel: "stackra.step.answer.v1",
  /** How far apart the signer's and the verifier's clocks may be, in seconds. */
  skewSeconds: 300,
  /** The largest body either side reads, in bytes. */
  maxBodyBytes: 1_000_000,
});
