/**
 * Stackra file contract:
 * Purpose: `AppleAppAttestVerifierDriver`, the `AppAttestVerifier` over Apple App Attest (STA-3682, lifted from
 *          tanel-hq/agentic #172): `attest` runs Apple's nine server checks of a new key's attestation
 *          (`verifyAppAttestation`: the chain to Apple's App Attestation Root CA, the nonce over the challenge, the key
 *          id, the App ID, a zero counter, the environment, the credential id) and keeps the key in `AppAttestKeys`;
 *          `assert` checks an assertion by a kept key over the payload (`verifyAppAssertion`: the signature, the App ID,
 *          a counter above the stored one) and moves the counter on atomically, so a replay fails.
 * Boundary: pure Web Crypto plus the key store; the trust anchor is Apple's embedded root (`trustAnchors`, which a test
 *           subclass overrides with its own root, since an injected constructor parameter must be a class). Never
 *           throws: anything unreadable is `invalid`, a store failure `unverifiable`, and with no App ID configured
 *           every attestation is refused and every assertion `unverifiable`. Logs nothing; the service counts
 *           outcomes.
 * Runtime: isomorphic
 * Governing contract: STA-3682; Apple, "Validating apps that connect to your server".
 */
import { Driver } from "@stackra/container";

import type { AppleAppAttestConfig } from "#config/apple-app-attest.config";
import { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";
import { AppAttestVerifier } from "#contracts/ports/app-attest-verifier.port";
import type { AppAttestKeys } from "#contracts/ports/app-attest-keys.port";
import { APPLE_APP_ATTESTATION_ROOT } from "#core/constants/apple-app-attestation-root.constant";
import { decodeBase64 } from "#core/functions/decode-base64.function";
import { verifyAppAssertion } from "#core/functions/verify-app-assertion.function";
import { verifyAppAttestation } from "#core/functions/verify-app-attestation.function";

/** Standard base64 of `bytes`. */
function base64Of(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return btoa(binary);
}

/**
 * Apple App Attest on the server.
 *
 * @example
 * const verifier = new AppleAppAttestVerifierDriver(buildConfig(AppleAppAttestConfig), new MemoryAppAttestKeysDriver());
 */
export class AppleAppAttestVerifierDriver extends Driver(AppAttestVerifier) {
  /** The App ID and the development switch. */
  private readonly config: AppleAppAttestConfig;

  /** The attested keys. */
  private readonly keys: AppAttestKeys;

  /**
   * @param config - the App ID and whether development keys pass.
   * @param keys - where attested keys and their counters live.
   */
  constructor(config: AppleAppAttestConfig, keys: AppAttestKeys) {
    super();
    this.config = config;
    this.keys = keys;
  }

  /** Runs Apple's attestation checks and keeps the key; `true` when every check passed. */
  async attest(input: {
    readonly keyId: string;
    readonly attestation: string;
    readonly challenge: string;
  }): Promise<boolean> {
    const attestation = decodeBase64(input.attestation);
    if (this.config.appId === "" || attestation === null) return false;
    try {
      const now = new Date();
      const result = await verifyAppAttestation({
        attestation,
        keyId: input.keyId,
        challenge: input.challenge,
        appId: this.config.appId,
        roots: this.trustAnchors(),
        allowDevelopment: this.config.allowDevelopment,
        now,
      });
      if (!result.ok) return false;
      await this.keys.put({
        keyId: input.keyId,
        publicKeyInfo: base64Of(result.publicKeyInfo),
        counter: 0,
        environment: result.environment,
        lastUsedAt: now,
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Checks an assertion by a kept key over `payload` and moves the key's counter on. */
  async assert(
    proof: { readonly keyId: string; readonly assertion: string },
    payload: string,
    at: Date,
  ): Promise<DeviceProofOutcome> {
    if (this.config.appId === "") return DeviceProofOutcome.Unverifiable;
    try {
      const key = await this.keys.get(proof.keyId);
      const assertion = decodeBase64(proof.assertion);
      const publicKeyInfo = key === undefined ? null : decodeBase64(key.publicKeyInfo);
      if (key === undefined || assertion === null || publicKeyInfo === null)
        return DeviceProofOutcome.Invalid;
      const result = await verifyAppAssertion({
        assertion,
        clientData: payload,
        publicKeyInfo,
        previousCounter: key.counter,
        appId: this.config.appId,
      });
      if (!result.ok) return DeviceProofOutcome.Invalid;
      // Only a counter still below the new one moves on, so two requests replaying one assertion cannot both pass.
      return (await this.keys.advance(proof.keyId, result.counter, at))
        ? DeviceProofOutcome.Verified
        : DeviceProofOutcome.Invalid;
    } catch {
      return DeviceProofOutcome.Unverifiable;
    }
  }

  /**
   * The trust anchors an attestation's chain must end in, DER: Apple's App Attestation Root CA. Only a test subclass
   * overrides it, with the root of its made-up App Attest world; production never does.
   */
  protected trustAnchors(): readonly Uint8Array[] {
    return [decodeBase64(APPLE_APP_ATTESTATION_ROOT) ?? new Uint8Array()];
  }
}
