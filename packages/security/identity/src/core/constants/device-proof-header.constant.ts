/**
 * Stackra file contract:
 * Purpose: `DEVICE_PROOF_HEADER`, the request header a native app's device proof travels in (lower case), as JSON
 *          (`DeviceProof`).
 * Boundary: a module-level constant shared by the app helper (`proveDevice`) and the server
 *           (`DeviceAttestationService.judge`); a host's CORS list allows it on the requests that take a proof.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */

/** The device proof header. */
export const DEVICE_PROOF_HEADER = "x-device-proof";
