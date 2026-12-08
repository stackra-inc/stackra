/**
 * Stackra file contract:
 * Purpose: unit tests of `DeviceAttestationService` (STA-3682): a challenge is single use and lapses; an iOS assertion
 *          and an Android token are checked over the payload bound to the challenge and the subject; monitor mode
 *          records every outcome and tightens nothing; enforce mode makes every outcome but `verified` strict and
 *          `assertVerified` refuses it with one generic refusal; off mode checks nothing; a malformed header is
 *          `invalid`, a missing one `absent`, a failing verifier `unverifiable`; key registration spends a challenge.
 * Boundary: test only; the memory challenge store, recording verifier stubs, a fixed clock and a line logger.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3682.
 */
import { buildConfig } from "@stackra/config";
import { Driver } from "@stackra/container";
import { Clock, Logger } from "@stackra/contracts";
import { beforeEach, describe, expect, it } from "@stackra/testing";

import { DeviceAttestationConfig } from "#config/device-attestation.config";
import { DeviceAttestationMode } from "#contracts/enums/device-attestation-mode.enum";
import { DeviceProofOutcome } from "#contracts/enums/device-proof-outcome.enum";
import { AppAttestVerifier } from "#contracts/ports/app-attest-verifier.port";
import { PlayIntegrityVerifier } from "#contracts/ports/play-integrity-verifier.port";
import { DEVICE_PROOF_CHECKED } from "#core/constants/device-proof-checked.constant";
import { MemoryDeviceChallengesDriver } from "#core/drivers/memory-device-challenges.driver";
import { DeviceAttestationRefusedError } from "#core/errors/device-attestation-refused.error";
import { base64UrlOf } from "#core/functions/base64-url-of.function";
import { deviceProofPayload } from "#core/functions/device-proof-payload.function";
import { DeviceAttestationService } from "#core/services/device-attestation.service";

/** A fixed clock the test moves. */
class MovableClockDriver extends Driver(Clock) {
  at = new Date("2026-12-08T09:00:00Z");

  now(): Date {
    return new Date(this.at);
  }
}

/** A logger that keeps its info lines. */
class LinesLoggerDriver extends Driver(Logger) {
  readonly lines: { event: string; fields: Record<string, unknown> }[] = [];

  debug(): void {}

  info(event: string, fields: Record<string, unknown> = {}): void {
    this.lines.push({ event, fields });
  }

  warn(): void {}

  error(): void {}
}

/** An App Attest verifier that answers `outcome` and keeps what it saw. */
class StubAppAttestDriver extends Driver(AppAttestVerifier) {
  readonly payloads: string[] = [];

  outcome: DeviceProofOutcome = DeviceProofOutcome.Verified;

  async attest(): Promise<boolean> {
    return true;
  }

  async assert(_proof: unknown, payload: string): Promise<DeviceProofOutcome> {
    this.payloads.push(payload);
    if (this.outcome === DeviceProofOutcome.Unverifiable) throw new Error("apple unreachable");
    return this.outcome;
  }
}

/** A Play Integrity verifier that answers `outcome` and keeps the request hashes. */
class StubPlayIntegrityDriver extends Driver(PlayIntegrityVerifier) {
  readonly hashes: string[] = [];

  outcome: DeviceProofOutcome = DeviceProofOutcome.Verified;

  async verify(_token: string, requestHash: string): Promise<DeviceProofOutcome> {
    this.hashes.push(requestHash);
    return this.outcome;
  }
}

const KEY_ID = `${"A".repeat(43)}=`;
const EMAIL = "rana@acme.example";

/** An iOS proof header for `challenge`. */
function ios(challenge: string): string {
  return JSON.stringify({ platform: "ios", challenge, keyId: KEY_ID, assertion: "QUJD" });
}

describe("DeviceAttestationService", () => {
  let clock: MovableClockDriver;
  let logger: LinesLoggerDriver;
  let apple: StubAppAttestDriver;
  let google: StubPlayIntegrityDriver;

  /** A service in `mode`. */
  function serviceIn(mode: DeviceAttestationMode = DeviceAttestationMode.Monitor) {
    return new DeviceAttestationService(
      buildConfig(DeviceAttestationConfig, { values: { mode } }),
      new MemoryDeviceChallengesDriver(),
      apple,
      google,
      logger,
      clock,
    );
  }

  beforeEach(() => {
    clock = new MovableClockDriver();
    logger = new LinesLoggerDriver();
    apple = new StubAppAttestDriver();
    google = new StubPlayIntegrityDriver();
  });

  it("ships monitor mode with five-minute challenges", () => {
    const config = buildConfig(DeviceAttestationConfig);
    expect([config.mode, config.challengeSeconds]).toEqual([DeviceAttestationMode.Monitor, 300]);
  });

  it("verifies an iOS assertion over the payload bound to the challenge and the subject", async () => {
    const attestation = serviceIn();
    const { challenge } = await attestation.challenge();
    const judgement = await attestation.judge(ios(challenge), ` ${EMAIL.toUpperCase()} `);
    expect(judgement).toEqual({ outcome: DeviceProofOutcome.Verified, strict: false });
    expect(apple.payloads).toEqual([deviceProofPayload("stackra-device-proof", challenge, EMAIL)]);
  });

  it("verifies an Android token whose request hash is the payload's", async () => {
    const attestation = serviceIn();
    const { challenge } = await attestation.challenge();
    const header = JSON.stringify({ platform: "android", challenge, token: "eyJ.abc" });
    expect((await attestation.judge(header, EMAIL)).outcome).toBe(DeviceProofOutcome.Verified);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(deviceProofPayload("stackra-device-proof", challenge, EMAIL)),
    );
    expect(google.hashes).toEqual([base64UrlOf(new Uint8Array(digest))]);
  });

  it("spends a challenge once and refuses a lapsed one", async () => {
    const attestation = serviceIn();
    const { challenge } = await attestation.challenge();
    await attestation.judge(ios(challenge), EMAIL);
    expect((await attestation.judge(ios(challenge), EMAIL)).outcome).toBe(
      DeviceProofOutcome.Invalid,
    );
    const late = await attestation.challenge();
    clock.at = new Date(clock.at.getTime() + 301_000);
    expect((await attestation.judge(ios(late.challenge), EMAIL)).outcome).toBe(
      DeviceProofOutcome.Invalid,
    );
  });

  it("answers absent, invalid and unverifiable without throwing", async () => {
    const attestation = serviceIn();
    expect((await attestation.judge(null, EMAIL)).outcome).toBe(DeviceProofOutcome.Absent);
    expect((await attestation.judge("not json", EMAIL)).outcome).toBe(DeviceProofOutcome.Invalid);
    apple.outcome = DeviceProofOutcome.Unverifiable;
    const { challenge } = await attestation.challenge();
    expect((await attestation.judge(ios(challenge), EMAIL)).outcome).toBe(
      DeviceProofOutcome.Unverifiable,
    );
  });

  it("records every outcome in monitor mode and tightens nothing", async () => {
    const attestation = serviceIn(DeviceAttestationMode.Monitor);
    const judgement = await attestation.judge(null, EMAIL);
    expect(judgement.strict).toBe(false);
    expect(() => attestation.assertVerified(judgement)).not.toThrow();
    expect(logger.lines).toEqual([
      {
        event: DEVICE_PROOF_CHECKED,
        fields: { platform: "none", outcome: "absent", mode: "monitor", strict: false },
      },
    ]);
  });

  it("makes every unverified outcome strict in enforce mode and refuses it on request", async () => {
    const attestation = serviceIn(DeviceAttestationMode.Enforce);
    const absent = await attestation.judge(undefined, EMAIL);
    expect(absent.strict).toBe(true);
    expect(() => attestation.assertVerified(absent)).toThrow(DeviceAttestationRefusedError);
    const { challenge } = await attestation.challenge();
    const verified = await attestation.judge(ios(challenge), EMAIL);
    expect(verified).toEqual({ outcome: DeviceProofOutcome.Verified, strict: false });
    expect(() => attestation.assertVerified(verified)).not.toThrow();
  });

  it("checks nothing when off", async () => {
    const attestation = serviceIn(DeviceAttestationMode.Off);
    expect(await attestation.judge("not json", EMAIL)).toEqual({
      outcome: DeviceProofOutcome.Absent,
      strict: false,
    });
    expect(logger.lines).toEqual([]);
  });

  it("registers an App Attest key only for a fresh challenge", async () => {
    const attestation = serviceIn();
    const { challenge } = await attestation.challenge();
    const input = { keyId: KEY_ID, attestation: "QUJD", challenge };
    expect(await attestation.registerAppAttestKey(input)).toBe(true);
    expect(await attestation.registerAppAttestKey(input)).toBe(false);
  });
});
