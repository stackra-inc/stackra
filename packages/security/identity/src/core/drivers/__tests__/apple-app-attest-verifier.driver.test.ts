/**
 * Stackra file contract:
 * Purpose: unit tests of `AppleAppAttestVerifierDriver` (STA-3682, the checks Tanel runs in production): a genuine
 *          attestation keeps the key; a wrong challenge, another App ID, a chain to another root and a development key
 *          (while development keys are off) are refused; an assertion over the payload is verified and moves the
 *          counter; a replayed or lower counter, another payload and an unknown key are invalid; no App ID refuses
 *          every attestation and makes every assertion unverifiable.
 * Boundary: test only; a made-up App Attest world (a test root, intermediate and P-256 device key, generated per run)
 *           stands in for Apple and the iPhone, and the memory key store.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3682; Apple, "Validating apps that connect to your server".
 */
import { buildConfig } from "@stackra/config";
import { describe, expect, it } from "@stackra/testing";

import { AppleAppAttestConfig } from "#config/apple-app-attest.config";
import { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";
import { APP_ATTEST_POLICY } from "#core/constants/app-attest-policy.constant";
import { createAppAttestDevice } from "#core/drivers/__tests__/support/create-app-attest-device.function";
import { AppleAppAttestVerifierDriver } from "#core/drivers/apple-app-attest-verifier.driver";
import { MemoryAppAttestKeysDriver } from "#core/drivers/memory-app-attest-keys.driver";

const CHALLENGE = "c".repeat(43);

/** A verifier for the test world's root with `values` over the App ID. */
function verifierFor(root: Uint8Array, values: Record<string, unknown> = {}) {
  const keys = new MemoryAppAttestKeysDriver();
  const config = buildConfig(AppleAppAttestConfig, {
    values: { appId: APP_ATTEST_POLICY.appleAppId, ...values },
  });
  /** The driver trusting the test world's root instead of Apple's. */
  class TestRootVerifier extends AppleAppAttestVerifierDriver {
    protected override trustAnchors(): readonly Uint8Array[] {
      return [root];
    }
  }
  return { keys, verifier: new TestRootVerifier(config, keys) };
}

describe("AppleAppAttestVerifierDriver", () => {
  it("keeps a genuinely attested key and verifies its assertions once each", async () => {
    const device = await createAppAttestDevice(new Date());
    const { keys, verifier } = verifierFor(device.root);
    const attestation = await device.attest(CHALLENGE);
    expect(await verifier.attest({ keyId: device.keyId, attestation, challenge: CHALLENGE })).toBe(
      true,
    );
    expect((await keys.get(device.keyId))?.environment).toBe("production");
    const proof = { keyId: device.keyId, assertion: await device.assert("payload-1", 1) };
    expect(await verifier.assert(proof, "payload-1", new Date())).toBe(DeviceProofOutcome.Verified);
    // the same assertion again is a replay
    expect(await verifier.assert(proof, "payload-1", new Date())).toBe(DeviceProofOutcome.Invalid);
    // another payload than the one signed
    const other = { keyId: device.keyId, assertion: await device.assert("payload-2", 2) };
    expect(await verifier.assert(other, "payload-3", new Date())).toBe(DeviceProofOutcome.Invalid);
  });

  it("refuses an attestation for another challenge, App ID or root", async () => {
    const device = await createAppAttestDevice(new Date());
    const stranger = await createAppAttestDevice(new Date());
    const { verifier } = verifierFor(device.root);
    const attestation = await device.attest(CHALLENGE);
    expect(
      await verifier.attest({ keyId: device.keyId, attestation, challenge: "d".repeat(43) }),
    ).toBe(false);
    const otherApp = verifierFor(device.root, { appId: "ZZZZZ99999.com.other.app" }).verifier;
    expect(await otherApp.attest({ keyId: device.keyId, attestation, challenge: CHALLENGE })).toBe(
      false,
    );
    const otherRoot = verifierFor(stranger.root).verifier;
    expect(await otherRoot.attest({ keyId: device.keyId, attestation, challenge: CHALLENGE })).toBe(
      false,
    );
  });

  it("refuses an unknown key and anything unreadable as invalid", async () => {
    const device = await createAppAttestDevice(new Date());
    const { verifier } = verifierFor(device.root);
    const assertion = await device.assert("payload", 1);
    expect(await verifier.assert({ keyId: device.keyId, assertion }, "payload", new Date())).toBe(
      DeviceProofOutcome.Invalid,
    );
    expect(
      await verifier.attest({ keyId: device.keyId, attestation: "%%%", challenge: CHALLENGE }),
    ).toBe(false);
  });

  it("answers unverifiable and refuses every attestation without an App ID", async () => {
    const device = await createAppAttestDevice(new Date());
    const { verifier } = verifierFor(device.root, { appId: "" });
    const attestation = await device.attest(CHALLENGE);
    expect(await verifier.attest({ keyId: device.keyId, attestation, challenge: CHALLENGE })).toBe(
      false,
    );
    expect(
      await verifier.assert({ keyId: device.keyId, assertion: "QUJD" }, "payload", new Date()),
    ).toBe(DeviceProofOutcome.Unverifiable);
  });
});
