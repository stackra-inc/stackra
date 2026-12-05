/**
 * Stackra file contract:
 * Purpose: `REMOTE_STEP_WIRE`, the remote step's header names and its clock skew: the key id, the time and the
 *          signature headers both directions carry, and how far apart the two clocks may be.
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
  /** The header carrying the HMAC SHA-256 signature of `<time>.<body>`, hex. */
  signatureHeader: "x-step-signature",
  /** How far apart the signer's and the verifier's clocks may be, in seconds. */
  skewSeconds: 300,
});
