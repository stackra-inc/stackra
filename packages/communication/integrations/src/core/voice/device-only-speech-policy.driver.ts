/**
 * Stackra file contract:
 * Purpose: `DeviceOnlySpeechPolicyDriver`, the safe `SpeechPolicySource` a host has until it binds one over identity
 *          and the assistant's configuration: everyone is an unknown age, an unknown age is a minor, no residency
 *          region is set and only a provider that keeps nothing may serve. `SpeechService` therefore refuses every
 *          cloud session (`CloudSpeechRefusedError`, reason `minor`), and speech stays on the device.
 * Boundary: the package's only speech policy driver (`device_only_speech_policy`), so a host that wires speech
 *           without choosing a policy gets this one, never an open default. It reads nothing and asks no one. A host
 *           replaces it with its own driver and proves that one with `checkSpeechPolicy` from `./testing`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 26 and 27; phase 3 amendment, final check F-L1); ADR 0294 (decision 16).
 */
import { Driver } from "@stackra/container";

import { SpeechPolicySource } from "#contracts/voice/speech-policy-source.port";

/**
 * A speech policy that keeps every session on the device.
 *
 * @example
 * const speech = new SpeechService(store, regions, meter, new DeviceOnlySpeechPolicyDriver(), request);
 */
export class DeviceOnlySpeechPolicyDriver extends Driver(SpeechPolicySource) {
  /** Answers an unknown age for everyone: this driver knows no one. */
  async minorStatus(): Promise<boolean | undefined> {
    return undefined;
  }

  /** Answers the strict mode, in which every unknown age is a minor. */
  async minors(): Promise<{ readonly mode: "strict"; readonly unknownAgeIsMinor: true }> {
    return { mode: "strict", unknownAgeIsMinor: true };
  }

  /** Answers no residency region, so no cloud provider has anywhere it may send audio. */
  async residency(): Promise<string | undefined> {
    return undefined;
  }

  /** Answers that only a provider that keeps nothing may serve. */
  async zeroRetention(): Promise<boolean> {
    return true;
  }
}
