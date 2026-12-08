/**
 * Stackra file contract:
 * Purpose: `AttestationRefusal`, the name of the App Attest check that failed: logged as a word, never with the
 *          object, the key id or anything else from the device.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3682 (lifted from tanel-hq/agentic #172); Apple, "Validating apps that connect to your
 *                     server".
 */

/** Which App Attest check failed. */
export type AttestationRefusal =
  | "malformed"
  | "format"
  | "chain"
  | "nonce"
  | "key_id"
  | "app_id"
  | "counter"
  | "environment"
  | "credential_id"
  | "signature";
