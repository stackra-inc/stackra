/**
 * Stackra file contract:
 * Purpose: `DeviceIntegrity`, the part of `@expo/app-integrity` (and its key store) `proveDevice` uses, passed in by
 *          the app so this package takes no dependency on it: the platform, whether it is a real device, App Attest's
 *          key, attestation and assertion calls, Play Integrity's prepare and token calls, and where the attested key
 *          id is kept.
 * Boundary: a type only. The app passes `@expo/app-integrity`'s functions and a secure-store pair; a test passes fakes.
 * Runtime: react-native
 * Governing contract: STA-3682.
 */

/** The device integrity calls and the key id store. */
export interface DeviceIntegrity {
  /** `ios` or `android` (`Platform.OS`). */
  readonly platform: string;

  /** False on a simulator or emulator: no proof is made. */
  readonly isDevice: boolean;

  /** Whether App Attest is available on this iPhone. */
  readonly isAppAttestSupported: boolean;

  /** Makes a new App Attest key; answers its id. */
  readonly generateKey: () => Promise<string>;

  /** Attests `keyId` for `challenge`; answers the attestation object, base64. */
  readonly attestKey: (keyId: string, challenge: string) => Promise<string>;

  /** Signs `payload` with `keyId`; answers the assertion, base64. */
  readonly generateAssertion: (keyId: string, payload: string) => Promise<string>;

  /** Prepares Play Integrity standard requests for the Cloud project number. */
  readonly prepareIntegrity: (project: string) => Promise<void>;

  /** A Play Integrity standard token for `requestHash`. */
  readonly requestIntegrityToken: (requestHash: string) => Promise<string>;

  /** Reads the kept App Attest key id, or `null`. */
  readonly readKeyId: () => Promise<string | null>;

  /** Keeps the App Attest key id. */
  readonly writeKeyId: (keyId: string) => Promise<void>;

  /** Forgets the kept key id (the key is gone after a reinstall). */
  readonly clearKeyId: () => Promise<void>;
}
