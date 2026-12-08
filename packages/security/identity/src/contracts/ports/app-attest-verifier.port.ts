/**
 * Stackra file contract:
 * Purpose: the `AppAttestVerifier` port: Apple App Attest on the server (STA-3682). `attest` checks a new key's
 *          attestation object (Apple's certificate chain to the App Attest root, the App ID, the nonce over the
 *          challenge, the AAGUID) and keeps the key; `assert` checks an assertion by a kept key over a request's
 *          payload and moves the key's counter on, so a replayed assertion fails.
 * Boundary: an abstract class that is its own token. A driver never throws: anything it cannot read is `invalid`,
 *           anything it cannot check now is `unverifiable`. The App ID (team id and bundle id) is the driver's
 *           configuration, from the app's runway identity. A driver logs no key id, assertion or payload.
 * Runtime: isomorphic
 * Governing contract: STA-3682; Apple, "Validating apps that connect to your server".
 */
import { Port } from "@stackra/contracts";

import type { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";

/**
 * Verifies App Attest attestations and assertions.
 *
 * @example
 * await appAttest.attest({ keyId, attestation, challenge }); // true once the key is kept
 * await appAttest.assert({ keyId, assertion }, payload, new Date()); // "verified"
 */
export abstract class AppAttestVerifier extends Port {
  /** Type-only port key, so `DriverName<AppAttestVerifier>` narrows to this port's drivers. */
  declare readonly "~key": "identity.AppAttestVerifier";

  /** Checks a new key's attestation object made for `challenge` and keeps the key; `true` when it holds. */
  abstract attest(input: {
    readonly keyId: string;
    readonly attestation: string;
    readonly challenge: string;
  }): Promise<boolean>;

  /** Checks an assertion by a kept key over `payload`, moving its counter on. */
  abstract assert(
    proof: { readonly keyId: string; readonly assertion: string },
    payload: string,
    at: Date,
  ): Promise<DeviceProofOutcome>;
}
