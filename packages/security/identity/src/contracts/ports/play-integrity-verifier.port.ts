/**
 * Stackra file contract:
 * Purpose: the `PlayIntegrityVerifier` port: Google Play Integrity on the server (STA-3682): decodes a standard token
 *          and checks that its request hash is the payload's, its package is the app's, the app is recognised by Play
 *          and the device meets integrity, and that the verdict is fresh.
 * Boundary: an abstract class that is its own token. A driver never throws: a verdict that does not hold is `invalid`,
 *           and without its Google credential (the owner's service account), or when Google does not answer, a token
 *           is `unverifiable`, so a deploy without the credential still works in monitor mode. A driver logs no token.
 * Runtime: isomorphic
 * Governing contract: STA-3682; Google Play Integrity API (standard requests).
 */
import { Port } from "@stackra/contracts";

import type { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";

/**
 * Verifies Play Integrity tokens.
 *
 * @example
 * await playIntegrity.verify(token, requestHash, new Date()); // "verified"
 */
export abstract class PlayIntegrityVerifier extends Port {
  /** Type-only port key, so `DriverName<PlayIntegrityVerifier>` narrows to this port's drivers. */
  declare readonly "~key": "identity.PlayIntegrityVerifier";

  /** Checks `token`, whose request hash must be `requestHash` (base64url SHA-256 of the payload). */
  abstract verify(token: string, requestHash: string, at: Date): Promise<DeviceProofOutcome>;
}
