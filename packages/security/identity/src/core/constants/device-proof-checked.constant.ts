/**
 * Stackra file contract:
 * Purpose: `DEVICE_PROOF_CHECKED`, the logger event written at info level for every judged native request, with the
 *          platform, the outcome, the mode and whether the strict limits applied: the numbers a team watches in
 *          monitor mode before it enforces.
 * Boundary: a module-level constant (ADR 0231); the fields never hold a key id, a token, a proof or an address.
 * Runtime: isomorphic
 * Governing contract: STA-3682; ADR 0231; ADR 0184.
 */

/** Info level: one native request's device proof was judged. */
export const DEVICE_PROOF_CHECKED = "identity_device_proof_checked";
