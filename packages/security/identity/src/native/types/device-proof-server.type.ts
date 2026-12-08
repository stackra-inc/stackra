/**
 * Stackra file contract:
 * Purpose: `DeviceProofServer`, the two server calls `proveDevice` makes: fetch a fresh single-use challenge (with the
 *          Play Integrity Cloud project number, when the deployment has one) and register an App Attest key.
 * Boundary: a type only; the app implements both over its API client (the routes are the host's, over
 *           `DeviceAttestationService.challenge` and `registerAppAttestKey`).
 * Runtime: react-native
 * Governing contract: STA-3682.
 */

/** The server calls of a device proof. */
export interface DeviceProofServer {
  /** A fresh challenge, and the Play Integrity Cloud project number or `null` while Android proofs are not set up. */
  readonly challenge: () => Promise<{
    readonly challenge: string;
    readonly playIntegrityProject: string | null;
  }>;

  /** Registers an attested App Attest key; `true` when the server kept it. */
  readonly registerKey: (input: {
    readonly keyId: string;
    readonly attestation: string;
    readonly challenge: string;
  }) => Promise<boolean>;
}
