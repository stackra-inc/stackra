/**
 * Stackra file contract:
 * Purpose: `DeviceProof`, a native app's proof on one request (the `x-device-proof` header, as JSON): on iOS an App
 *          Attest assertion by a key attested here, on Android a Play Integrity standard token whose request hash is
 *          the base64url SHA-256 of `deviceProofPayload`; either made for one single-use server challenge.
 * Boundary: a type only; `DEVICE_PROOF_SCHEMA` parses the header into it. Nothing in it is personal data; it is never
 *           logged or sent to analytics.
 * Runtime: isomorphic
 * Governing contract: STA-3682.
 */

/** An App Attest assertion (iOS) or a Play Integrity token (Android) for one request. */
export type DeviceProof =
  | {
      /** iOS. */
      readonly platform: "ios";
      /** The server challenge the proof was made for. */
      readonly challenge: string;
      /** The App Attest key id (base64 of the key's SHA-256). */
      readonly keyId: string;
      /** The assertion object, base64. */
      readonly assertion: string;
    }
  | {
      /** Android. */
      readonly platform: "android";
      /** The server challenge the proof was made for. */
      readonly challenge: string;
      /** The Play Integrity standard token as the app got it. */
      readonly token: string;
    };
